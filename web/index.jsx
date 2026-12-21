import React, {
    createContext,
    useContext,
    useCallback,
    useEffect,
    useState,
} from "react";
import { Route } from "react-router-dom";

import { APIContext } from "@mwdb-web/commons/api";
import { AuthContext } from "@mwdb-web/commons/auth";
import { ObjectContext } from "@mwdb-web/commons/context";
import { DataTable, RequiresCapability } from "@mwdb-web/commons/ui";
import { AttributeRenderer } from "@mwdb-web/components/ShowObject/common/AttributeRenderer";

import { AnalyzerRow } from "./commons";
import "./style.css";
import { TriageAnalysis } from "./triage";
import {
    jbxExternalButton,
    jbxReportButton,
    jbxScore,
    jbxThreatBadge,
    prettyPrint,
    scoreToSeverity,
    triageScore,
    triageTag,
} from "./lambdas";
import { JoeSandboxAnalysis, JoeSandboxReportView } from "./joesandbox";

const hiddenAttributeKeys = [
    "triage",
    "triage-submission",
    "joesandbox-results",
];

function AnalyzersBox() {
    const api = useContext(APIContext);
    const auth = useContext(AuthContext);
    const context = useContext(ObjectContext);
    const [attributeDefinitions, setAttributeDefinitions] = useState(null);
    const { setObjectError } = context;
    const enabled =
        auth.user?.capabilities &&
        auth.user?.capabilities.includes("analyzers_access") &&
        context.object?.type === "file";

    async function updateAttributeDefinitions() {
        try {
            const response = await api.getAttributeDefinitions("read");
            const keyDefinitions = response.data.attribute_definitions.reduce(
                (agg, definition) => ({
                    ...agg,
                    [definition.key]: definition,
                }),
                {}
            );
            setAttributeDefinitions(keyDefinitions);
        } catch (error) {
            setObjectError(error);
        }
    }

    const getAttributeDefinitions = useCallback(updateAttributeDefinitions, [
        api,
        setObjectError,
    ]);

    useEffect(() => {
        if (!enabled) return;
        getAttributeDefinitions();
    }, [getAttributeDefinitions, enabled]);

    if (!enabled) return [];

    return (
        <div className="card">
            <div className="card-header">Analyzers</div>
            {attributeDefinitions ? (
                <DataTable>
                    <AnalyzerRow label="Recorded Future Triage">
                        <TriageAnalysis
                            attributeDefinitions={attributeDefinitions}
                        />
                    </AnalyzerRow>
                    <AnalyzerRow label="JoeSandbox">
                        <JoeSandboxAnalysis
                            attributeDefinitions={attributeDefinitions}
                        />
                    </AnalyzerRow>
                </DataTable>
            ) : (
                []
            )}
        </div>
    );
}

const HideAttributesContext = createContext([]);

function containsAnyKey(obj, keys) {
    for (let key of keys) {
        if (key in obj) {
            return true;
        }
    }
    return false;
}

function ShowHiddenAttributes({ attributes }) {
    const [attributesHidden, setAttributesHidden] = useContext(
        HideAttributesContext
    );
    if (!attributesHidden) {
        return [];
    }
    if (!containsAnyKey(attributes, hiddenAttributeKeys)) {
        return [];
    }
    return (
        <div
            className="text-right"
            style={{
                backgroundColor: "rgba(0, 0, 0, 0.03)",
            }}
        >
            <button
                className="btn btn-link"
                onClick={(ev) => {
                    ev.preventDefault();
                    setAttributesHidden(false);
                }}
            >
                (show hidden)
            </button>
        </div>
    );
}

function HiddenAttributeRenderer(props) {
    const [attributesHidden, setAttributesHidden] = useContext(
        HideAttributesContext
    );
    if (attributesHidden) {
        return [];
    }
    return <AttributeRenderer {...props} />;
}

function ShowObjectLeftColumn({ children }) {
    const attributesHiddenState = useState(true);
    return (
        <HideAttributesContext.Provider value={attributesHiddenState}>
            {children}
        </HideAttributesContext.Provider>
    );
}

export default () => ({
    routes: [
        <Route
            path="joesandbox/:reportId"
            element={
                <RequiresCapability capability={"analyzers_access"}>
                    <JoeSandboxReportView />
                </RequiresCapability>
            }
        />,
    ],
    capabilities: [
        {
            analyzers_access: "Access to external analyzers",
        },
    ],
    showObjectLeftColumnReplace: [ShowObjectLeftColumn],
    showObjectMainBoxAfter: [AnalyzersBox],
    attributesListBefore: [ShowHiddenAttributes],
    attributeRenderers: Object.fromEntries(
        hiddenAttributeKeys.map((key) => [key, HiddenAttributeRenderer])
    ),
    mustacheExtensions: [
        {
            triageTag,
            prettyPrint,
            triageScore,
            jbxScore,
            jbxThreatBadge,
            jbxReportButton,
            jbxExternalButton,
            scoreToSeverity,
        },
    ],
});
