// Original structural diagnostics only: guards are not evaluated.
import {inspectMachine} from "./flow.mjs";

function visit(seeds, edges) {
  const seen = new Set(seeds), pending = [...seeds];
  for (let index = 0; index < pending.length; index++) {
    for (const next of edges.get(pending[index])) {
      if (!seen.has(next)) { seen.add(next); pending.push(next); }
    }
  }
  return seen;
}

/** Inspect a bounded workflow graph without executing events or field guards.
 * A terminal is a node with no outgoing edges. Terminal states can be intentional.
 * A structural path does not prove that its guards can ever be satisfied.
 */
export function analyzeMachine(machine) {
  inspectMachine(machine);
  const states = Object.keys(machine.nodes).sort();
  const forward = new Map(states.map(state => [state, new Set()]));
  const reverse = new Map(states.map(state => [state, new Set()]));
  let transitionCount = 0;
  for (const state of states) {
    for (const rule of Object.values(machine.nodes[state])) {
      forward.get(state).add(rule.to);
      reverse.get(rule.to).add(state);
      transitionCount++;
    }
  }
  const terminalStates = states.filter(state => forward.get(state).size === 0);
  const reachable = visit([machine.start], forward);
  const canReachTerminal = visit(terminalStates, reverse);
  return Object.freeze({
    schema: "ui-workflow-structure-v1",
    start: machine.start,
    stateCount: states.length,
    transitionCount,
    terminalStates: Object.freeze(terminalStates),
    reachableFromStart: Object.freeze(states.filter(state => reachable.has(state))),
    unreachableFromStart: Object.freeze(states.filter(state => !reachable.has(state))),
    reachableWithoutTerminalPath: Object.freeze(states.filter(state =>
      reachable.has(state) && !canReachTerminal.has(state))),
    guardFeasibilityChecked: false,
    executionAuthority: "NONE"
  });
}
