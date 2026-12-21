import logging

import boto3
import requests
from flask import g
from karton.core import Config as KartonConfig
from karton.core import Producer, Resource, Task
from karton.core.backend import KartonBackend
from karton.core.inspect import KartonState
from karton.core.task import TaskPriority
from mwdb.core.config import AppConfig, app_config
from mwdb.model import File
from typedconfig import Config, group_key, key, section

logger = logging.getLogger("mwdb.plugin.analyzers.joesandbox")


@section("joesandbox")
class JoeSandboxPluginConfig(Config):
    karton_config_path = key(cast=str, required=False)
    apiurl = key(cast=str, required=True)
    apikey = key(cast=str, required=True)
    s3_address = key(cast=str, required=True)
    s3_bucket = key(cast=str, required=True)
    s3_access_key = key(cast=str, required=True)
    s3_secret_key = key(cast=str, required=True)


class JoeSandboxPluginAppConfig(AppConfig):
    joesandbox = group_key(JoeSandboxPluginConfig)


joe_config = JoeSandboxPluginAppConfig(provider=app_config.provider).joesandbox


def joe_s3_client():
    return boto3.client(
        "s3",
        endpoint_url=joe_config.s3_address,
        aws_access_key_id=joe_config.s3_access_key,
        aws_secret_access_key=joe_config.s3_secret_key,
    )


def send_file_to_joesandbox(file: File) -> str:
    karton_config = KartonConfig(app_config.karton.config_path)
    producer = Producer(
        identity="mwdb.plugin.analyzers.joesandbox", config=karton_config
    )

    file_stream = file.open()

    try:
        feed_quality = g.auth_user.feed_quality
        task_priority = (
            TaskPriority.NORMAL if feed_quality == "high" else TaskPriority.LOW
        )
        task = Task(
            headers={"type": "joesandbox", "quality": feed_quality},
            payload={
                "sample": Resource(file.file_name, fd=file_stream, sha256=file.sha256),
            },
            priority=task_priority,
        )
        producer.send_task(task)
    finally:
        file_stream.close()

    file.add_attribute("joesandbox", task.root_uid, check_permissions=False)
    logger.info("File sent to Karton JoeSandbox - id=%s", task.root_uid)
    return task.root_uid


def get_latest_joesandbox_analysis(file: File):
    attributes = file.get_attributes(as_dict=True)

    if "joesandbox" not in attributes:
        return None

    root_uid = attributes["joesandbox"][-1]

    for result in attributes.get("joesandbox-results", []):
        if "karton_id" not in result:
            continue
        if result["karton_id"] != root_uid:
            continue
        return {
            **result,
            "status": "finished",
        }

    karton_config = KartonConfig(app_config.karton.config_path)
    karton_backend = KartonBackend(karton_config)
    karton_state = KartonState(karton_backend)

    if root_uid not in karton_state.analyses:
        return {
            "karton_id": root_uid,
            "status": "finished",
        }

    status = "running"
    if len(karton_state.analyses[root_uid].crashed_tasks) != 0:
        status = "crashed"
    elif len(karton_state.analyses[root_uid].pending_tasks) == 0:
        status = "finished"

    return {
        "karton_id": root_uid,
        "status": status,
    }


def get_joesandbox_quota_info():
    params = {"apikey": joe_config.apikey}
    resp = requests.post(f"{joe_config.apiurl}/v2/account/info", data=params)
    resp.raise_for_status()
    return resp.json()["data"]


def get_downloaded_report(root_uid: str):
    s3_name_prefix = "/".join([*root_uid[0:4], root_uid])
    logger.info(f"Looking for an object: {s3_name_prefix}/report.html")
    report = joe_s3_client().get_object(
        Bucket=joe_config.s3_bucket, Key=f"{s3_name_prefix}/report.html"
    )["Body"]
    return report
