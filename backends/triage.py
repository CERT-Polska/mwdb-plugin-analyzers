import logging

from flask import g
from karton.core import Config as KartonConfig
from karton.core import Producer, Resource, Task
from karton.core.backend import KartonBackend
from karton.core.inspect import KartonState
from karton.core.task import TaskPriority
from mwdb.core.config import app_config
from mwdb.model import File

logger = logging.getLogger("mwdb.plugin.analyzers.triage")


def send_file_to_triage(file: File) -> str:
    karton_config = KartonConfig(app_config.karton.config_path)
    producer = Producer(identity="mwdb.plugin.analyzers.triage", config=karton_config)

    file_stream = file.open()

    try:
        feed_quality = g.auth_user.feed_quality
        task_priority = (
            TaskPriority.NORMAL if feed_quality == "high" else TaskPriority.LOW
        )
        task = Task(
            headers={"type": "triage", "quality": feed_quality},
            payload={
                "sample": Resource(file.file_name, fd=file_stream, sha256=file.sha256),
            },
            priority=task_priority,
        )
        producer.send_task(task)
    finally:
        file_stream.close()

    file.add_attribute("triage-submission", task.root_uid, check_permissions=False)
    logger.info("File sent to Karton Triage - id=%s", task.root_uid)
    return task.root_uid


def get_latest_triage_analysis(file: File):
    attributes = file.get_attributes(as_dict=True)

    if "triage-submission" not in attributes:
        return None

    root_uid = attributes["triage-submission"][-1]

    for result in attributes.get("triage", []):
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

    return {"karton_id": root_uid, "status": status}
