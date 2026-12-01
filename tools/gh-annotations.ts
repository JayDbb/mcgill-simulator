/**
 * GitHub Actions workflow commands for the browser smoke, so a failing shard shows its failing
 * checks (with the measured values) as annotations: the public API serves those without a login,
 * the step log it does not. Pure formatting with an injected writer, so a unit test covers it.
 */

/** GitHub keeps only the first 10 annotations of each level per step; stay below that so the summary always fits. */
export const MAX_ERROR_ANNOTATIONS = 8;
/** Longer messages are cut so one measurement table cannot bury the others. */
export const MAX_MESSAGE_LENGTH = 400;
const MAX_TITLE_LENGTH = 80;

/** The escaping the runner expects in the message part of a command: % first, then CR and LF. */
export function escapeData(text: string): string {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

/** In a property value (title=...) the separators : and , must be escaped as well. */
export function escapeProperty(text: string): string {
  return escapeData(text).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

/** Cuts to `max` characters, ending in an ellipsis when something was removed. */
export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** One workflow command line, for example `::error title=smoke fail::draw calls 150 > 149`. */
export function workflowCommand(name: string, message: string, title?: string): string {
  const props = title === undefined ? "" : ` title=${escapeProperty(clip(title, MAX_TITLE_LENGTH))}`;
  return `::${name}${props}::${escapeData(clip(message, MAX_MESSAGE_LENGTH))}`;
}

/** True when the process runs inside a GitHub Actions job. */
export function inGithubActions(env: Record<string, string | undefined>): boolean {
  return env.GITHUB_ACTIONS === "true";
}

export interface Annotator {
  /** One failing check or page problem; past the cap only counted. */
  error(message: string, title?: string): void;
  notice(message: string, title?: string): void;
  group(name: string): void;
  endGroup(): void;
  /** The closing line of the shard: an error when anything failed, else a notice. */
  summary(shard: string, problems: number, sections: string): void;
}

/** An annotator that writes lines with `write`; when `enabled` is false every call does nothing. */
export function createAnnotator(enabled: boolean, write: (line: string) => void): Annotator {
  let errors = 0;
  const emit = (line: string): void => {
    if (enabled) write(line);
  };
  return {
    error(message, title = "smoke fail") {
      errors += 1;
      if (errors <= MAX_ERROR_ANNOTATIONS) emit(workflowCommand("error", message, title));
    },
    notice(message, title = "smoke") {
      emit(workflowCommand("notice", message, title));
    },
    group: (name) => emit(`::group::${escapeData(name)}`),
    endGroup: () => emit("::endgroup::"),
    summary(shard, problems, sections) {
      const hidden = Math.max(0, errors - MAX_ERROR_ANNOTATIONS);
      const more = hidden > 0 ? `; ${hidden} more in the log` : "";
      if (problems > 0) emit(workflowCommand("error", `shard ${shard} (${sections}): ${problems} problem(s)${more}`, "smoke shard failed"));
      else emit(workflowCommand("notice", `shard ${shard} (${sections}): passed`, "smoke shard passed"));
    },
  };
}
