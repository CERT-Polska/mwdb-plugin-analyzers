import logging

from mwdb.core.plugins import PluginAppContext

from .resources import (
    JoeSandboxGetReportResource,
    JoeSandboxQuotaInfoResource,
    JoeSandboxResource,
    TriageResource,
)

logger = logging.getLogger("mwdb.plugin.analyzers")


def entrypoint(app_context: PluginAppContext):
    app_context.register_resource(
        TriageResource, "/analyzers/triage/file/<hash64:identifier>"
    )
    app_context.register_resource(
        JoeSandboxResource, "/analyzers/joesandbox/file/<hash64:identifier>"
    )
    app_context.register_resource(
        JoeSandboxGetReportResource, "/analyzers/joesandbox/report/<root_uid>"
    )
    app_context.register_resource(
        JoeSandboxQuotaInfoResource, "/analyzers/joesandbox/info"
    )
