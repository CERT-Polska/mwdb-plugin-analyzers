import logging
from typing import Any

from flask import Response
from mwdb.core.service import Resource
from mwdb.model import File
from mwdb.resources import requires_authorization, requires_capabilities
from werkzeug.exceptions import NotFound

from .backends.joesandbox import (
    get_downloaded_report,
    get_joesandbox_quota_info,
    get_latest_joesandbox_analysis,
    send_file_to_joesandbox,
)
from .backends.triage import get_latest_triage_analysis, send_file_to_triage

logger = logging.getLogger("mwdb.plugin.analyzers")


class AnalyzersCapabilities:
    analyzers_access = "analyzers_access"


class TriageResource(Resource):
    @requires_authorization
    @requires_capabilities(AnalyzersCapabilities.analyzers_access)
    def get(self, identifier: str):
        db_file = File.access(identifier)
        if db_file is None:
            raise NotFound("Object not found or is not a file")
        status = get_latest_triage_analysis(db_file)
        if status is None:
            raise NotFound("No analysis found")
        return status, 200

    @requires_authorization
    @requires_capabilities(AnalyzersCapabilities.analyzers_access)
    def post(self, identifier: str) -> tuple[dict[str, Any], int]:
        db_file = File.access(identifier)
        if db_file is None:
            raise NotFound("Object not found or is not a file")
        root_uid = send_file_to_triage(db_file)
        return {"karton_id": root_uid, "status": "pending"}, 200


class JoeSandboxResource(Resource):
    @requires_authorization
    @requires_capabilities(AnalyzersCapabilities.analyzers_access)
    def get(self, identifier: str):
        db_file = File.access(identifier)
        if db_file is None:
            raise NotFound("Object not found or is not a file")
        status = get_latest_joesandbox_analysis(db_file)
        if status is None:
            raise NotFound("No analysis found")
        return status, 200

    @requires_authorization
    @requires_capabilities(AnalyzersCapabilities.analyzers_access)
    def post(self, identifier: str) -> tuple[dict[str, Any], int]:
        db_file = File.access(identifier)
        if db_file is None:
            raise NotFound("Object not found or is not a file")
        root_uid = send_file_to_joesandbox(db_file)
        return {"karton_id": root_uid, "status": "pending"}, 200


class JoeSandboxGetReportResource(Resource):
    @requires_authorization
    @requires_capabilities(AnalyzersCapabilities.analyzers_access)
    def get(self, root_uid: str):
        report = get_downloaded_report(root_uid)
        return Response(report, content_type="text/html; charset=utf-8")


class JoeSandboxQuotaInfoResource(Resource):
    @requires_authorization
    @requires_capabilities(AnalyzersCapabilities.analyzers_access)
    def get(self):
        return get_joesandbox_quota_info(), 200
