import React, { useContext, useEffect, useState, useCallback } from "react";

import { APIContext } from "@mwdb-web/commons/api";
import { ObjectContext } from "@mwdb-web/commons/context";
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

export function TriageAnalysis({ attributeDefinitions }) {
    const api = useContext(APIContext);
    const context = useContext(ObjectContext);
    const { setObjectError } = context;
    const [analysisStatus, setAnalysisStatus] = useState(null);

    async function submitAnalysis() {
        try {
            const response = await api.axios.post(
                `/analyzers/triage/file/${context.object.id}`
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
                `/analyzers/triage/file/${context.object.id}`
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
    }, [doFetchStatus]);

    if (!analysisStatus) {
        return <span>Loading...</span>;
    }

    if (!attributeDefinitions["triage"]) {
        return <span>Error: missing 'triage' attribute definition</span>;
    }

    return (
        <>
            {analysisStatus["analysis"] ? (
                <AttributeValue
                    value={analysisStatus}
                    attributeDefinition={attributeDefinitions["triage"]}
                />
            ) : (
                []
            )}
            <StartAnalysis
                status={analysisStatus["status"]}
                lastId={analysisStatus["karton_id"]}
                submitAnalysis={doSubmitAnalysis}
            />
        </>
    );
}
