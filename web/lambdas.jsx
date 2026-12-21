import {
    lambdaRenderer,
    lambdaTransformer,
} from "@mwdb-web/components/RichAttribute/lambdaTypes";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSearch } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router-dom";

export const triageTag = lambdaRenderer((text, options) => {
    const value = options.mustacheRenderer(text);
    if (value.startsWith("family:"))
        return <span className="badge badge-danger">{value}</span>;
    else return <span className="badge badge-primary">{value}</span>;
});

export const prettyPrint = lambdaTransformer((input) => {
    return JSON.stringify(input, null, 4);
});

export const triageScore = lambdaRenderer((text, options) => {
    const value = parseInt(options.mustacheRenderer(text));
    if (value < 5) {
        return <span className="badge badge-primary">Unknown: {value}</span>;
    } else if (value < 8) {
        return <span className="badge badge-warning">Suspicious: {value}</span>;
    } else {
        return <span className="badge badge-danger">Malicious: {value}</span>;
    }
});

function capitalize(val) {
    return String(val).charAt(0).toUpperCase() + String(val).slice(1);
}

export const jbxScore = lambdaRenderer((text, options) => {
    const value = options.mustacheRenderer(text);
    if (value === "clean") {
        return <span className="badge badge-success">Clean</span>;
    } else if (value === "suspicious") {
        return <span className="badge badge-warning">Suspicious</span>;
    } else if (value === "malicious") {
        return <span className="badge badge-danger">Malicious</span>;
    } else {
        return (
            <span className="badge badge-secondary">{capitalize(value)}</span>
        );
    }
});

export const jbxReportButton = lambdaRenderer((text, options) => {
    const value = options.mustacheRenderer(text);
    return (
        <Link to={`/joesandbox/${value}`}>
            <span className="badge badge-primary">
                <FontAwesomeIcon icon={faSearch} pull="left" />
                Show report
            </span>
        </Link>
    );
});

export const jbxExternalButton = lambdaRenderer((text, options) => {
    const value = options.mustacheRenderer(text);
    return (
        <a
            href={`https://jbxcloud.joesecurity.org/analysis/${value}`}
            target={"_blank"}
        >
            <span className="badge badge-primary">
                <FontAwesomeIcon icon={faSearch} pull="left" />
                Show analysis in jbxcloud.joesecurity.org
            </span>
        </a>
    );
});

export const jbxThreatBadge = lambdaRenderer((text, options) => {
    const value = options.mustacheRenderer(text);
    return <span className="badge badge-danger">{value}</span>;
});

export const scoreToSeverity = lambdaTransformer((input) => {
    const value = parseInt(input);
    if (value < 5) {
        return "primary";
    } else if (value < 8) {
        return "warning";
    } else {
        return "danger";
    }
});
