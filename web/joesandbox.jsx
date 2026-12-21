import React, { useContext, useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";

import { APIContext } from "@mwdb-web/commons/api";
import { ObjectContext } from "@mwdb-web/commons/context";
import { View } from "@mwdb-web/commons/ui";

import { faPlay, faSpinner, faBan } from "@fortawesome/free-solid-svg-icons";
import { ActionButton } from "./commons";

import { AttributeValue } from "@mwdb-web/components/ShowObject/common/AttributeValue";

function capitalize(val) {
    return String(val).charAt(0).toUpperCase() + String(val).slice(1);
}

function StartAnalysis({ status, lastId, submitAnalysis }) {
    const [pending, setPending] = useState(false);

    const analyze = useCallback(() => {
        setPending(true);
        submitAnalysis();
    }, []);

    if (pending) {
        return (
            <>
                <ActionButton
                    label="Spawned"
                    icon={faSpinner}
                    category="warning"
                    spin
                />
                {lastId ? lastId : []}
            </>
        );
    } else if (status === "finished") {
        if (lastId) {
            return (
                <ActionButton
                    label="Reanalyze"
                    icon={faPlay}
                    category="primary"
                    action={() => analyze()}
                />
            );
        } else {
            return (
                <>
                    <ActionButton
                        label="Analyze"
                        icon={faPlay}
                        category="success"
                        action={() => analyze()}
                    />
                    Analysis was never run for this sample
                </>
            );
        }
    } else if (status === "crashed") {
        return (
            <>
                <ActionButton label="Crashed" icon={faBan} category="danger" />
                {lastId}
            </>
        );
    } else {
        return (
            <>
                <ActionButton
                    label={capitalize(status)}
                    icon={faSpinner}
                    category="warning"
                    spin
                />
                {lastId}
            </>
        );
    }
}

export function JoeSandboxReportView() {
    const api = useContext(APIContext);
    const { reportId } = useParams();
    const [iframeURL, setIframeURL] = useState(null);

    const getJoeSandboxReport = useCallback(async () => {
        try {
            const response = await api.axios.get(
                `analyzers/joesandbox/report/${reportId}`,
                { responseType: "blob" }
            );
            setIframeURL(URL.createObjectURL(response.data));
        } catch (error) {
            console.error(error);
        }
    }, [reportId]);

    useEffect(() => {
        getJoeSandboxReport();
    }, [getJoeSandboxReport]);

    return (
        <View fluid ident="joeSandboxReport">
            {iframeURL ? (
                <iframe
                    src={iframeURL}
                    width="100%"
                    height="100%"
                    style={{ height: "90vh" }}
                />
            ) : (
                []
            )}
        </View>
    );
}

export function JoeSandboxAnalysis({ attributeDefinitions }) {
    const api = useContext(APIContext);
    const context = useContext(ObjectContext);
    const { setObjectError } = context;
    const [analysisStatus, setAnalysisStatus] = useState(null);
    const [quotaInfo, setQuotaInfo] = useState(null);
    const isAvailableQuota =
        quotaInfo &&
        quotaInfo["daily"]["remaining"] > 0 &&
        quotaInfo["monthly"]["remaining"] > 0;

    const getQuotaInfo = useCallback(async () => {
        try {
            const response = await api.axios.get("/analyzers/joesandbox/info");
            setQuotaInfo(response.data["quota"]);
        } catch (error) {
            setObjectError(error);
        }
    }, []);

    async function submitAnalysis() {
        try {
            const response = await api.axios.post(
                `/analyzers/joesandbox/file/${context.object.id}`
            );
            setAnalysisStatus(response.data);
        } catch (error) {
            setObjectError(error);
        }
    }

    const doSubmitAnalysis = useCallback(submitAnalysis, [
        api,
        context.object.id,
    ]);

    async function fetchStatus() {
        try {
            const response = await api.axios.get(
                `/analyzers/joesandbox/file/${context.object.id}`
            );
            setAnalysisStatus(response.data);
        } catch (error) {
            if (
                error.status === 404 &&
                error.response.data?.message === "No analysis found"
            ) {
                setAnalysisStatus({ status: "finished" });
                return;
            }
            setObjectError(error);
        }
    }

    const doFetchStatus = useCallback(fetchStatus, [api, context.object.id]);

    useEffect(() => {
        doFetchStatus();
        getQuotaInfo();
    }, [doFetchStatus]);

    if (!analysisStatus || !quotaInfo) {
        return <span>Loading...</span>;
    }

    if (!attributeDefinitions["joesandbox-results"]) {
        return (
            <span>
                Error: missing 'joesandbox-results' attribute definition
            </span>
        );
    }

    return (
        <>
            {analysisStatus["detection"] ? (
                <AttributeValue
                    value={analysisStatus}
                    attributeDefinition={
                        attributeDefinitions["joesandbox-results"]
                    }
                />
            ) : (
                []
            )}
            {isAvailableQuota ? (
                <StartAnalysis
                    status={analysisStatus["status"]}
                    lastId={analysisStatus["karton_id"]}
                    submitAnalysis={doSubmitAnalysis}
                />
            ) : (
                []
            )}
            {quotaInfo ? (
                <div className={!isAvailableQuota ? "text-danger" : ""}>
                    Remaining quota: daily {quotaInfo["daily"]["remaining"]},
                    monthly {quotaInfo["monthly"]["remaining"]}
                </div>
            ) : (
                []
            )}
        </>
    );
}
