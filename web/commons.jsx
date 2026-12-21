import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import "./style.css";

export function ActionButton({
    label,
    icon,
    category,
    spin = false,
    action = null,
}) {
    return (
        <button
            className="unstyled-btn"
            onClick={(ev) => {
                ev.preventDefault();
                action && action();
            }}
            style={action ? {} : { cursor: "default", pointerEvents: "none" }}
        >
            <span className={`badge badge-${category} m-2 p-2`}>
                {label}
                <span className="ml-2">
                    <FontAwesomeIcon icon={icon} spin={spin} />
                </span>
            </span>
        </button>
    );
}

export function AnalyzerRow({ label, children }) {
    return (
        <tr className="flickerable">
            <th>{label}</th>
            <td>{children}</td>
        </tr>
    );
}
