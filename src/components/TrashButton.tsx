import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrashCan } from "@fortawesome/free-solid-svg-icons";

export function TrashButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="grid size-11 shrink-0 place-items-center rounded-xl text-signal" onClick={onClick} aria-label={label}>
      <FontAwesomeIcon icon={faTrashCan} />
    </button>
  );
}
