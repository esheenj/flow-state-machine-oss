import test from "node:test";
import assert from "node:assert/strict";
import {analyzeMachine} from "../src/analyze.mjs";
import {FlowFault} from "../src/flow.mjs";

test("reports unreachable nodes separately from reachable trapped cycles", () => {
  const machine = {start:"draft",nodes:{
    done:{}, orphan:{finish:{to:"done"}},
    draft:{review:{to:"review"}, trap:{to:"loop"}},
    review:{finish:{to:"done"}}, loop:{again:{to:"loop"}}
  }};
  const before = structuredClone(machine), report = analyzeMachine(machine);
  assert.deepEqual(report, {
    schema:"ui-workflow-structure-v1", start:"draft", stateCount:5, transitionCount:5,
    terminalStates:["done"], reachableFromStart:["done","draft","loop","review"],
    unreachableFromStart:["orphan"], reachableWithoutTerminalPath:["loop"],
    guardFeasibilityChecked:false, executionAuthority:"NONE"
  });
  assert.deepEqual(machine,before);
  assert(Object.isFrozen(report));
  for(const key of ["terminalStates","reachableFromStart","unreachableFromStart",
                    "reachableWithoutTerminalPath"]) assert(Object.isFrozen(report[key]));
});
test("a cycle with an exit has a terminal path while a closed cycle does not", () => {
  const nodes = {a:{next:{to:"b"}},b:{repeat:{to:"a"},finish:{to:"done"}},done:{}};
  assert.deepEqual(analyzeMachine({start:"a",nodes}).reachableWithoutTerminalPath,[]);
  delete nodes.b.finish;
  assert.deepEqual(analyzeMachine({start:"a",nodes}).reachableWithoutTerminalPath,["a","b"]);
});
test("a terminal start and a wholly cyclic graph have distinct reports", () => {
  const terminal = analyzeMachine({start:"done",nodes:{done:{}}});
  assert.deepEqual(terminal.reachableFromStart,["done"]);
  assert.deepEqual(terminal.terminalStates,["done"]);
  assert.deepEqual(terminal.reachableWithoutTerminalPath,[]);
  const cycle = analyzeMachine({start:"loop",nodes:{loop:{repeat:{to:"loop"}}}});
  assert.deepEqual(cycle.terminalStates,[]);
  assert.deepEqual(cycle.reachableWithoutTerminalPath,["loop"]);
});
test("structural reachability never claims a conditional edge can execute", () => {
  const machine={start:"draft",nodes:{draft:{send:{to:"done",
    require:{field:"allowed",equals:true}}},done:{}}};
  const result=analyzeMachine(machine);
  assert.deepEqual(result.reachableFromStart,["done","draft"]);
  assert.equal(result.guardFeasibilityChecked,false);
  assert.equal(result.executionAuthority,"NONE");
});
test("counts parallel event edges and handles prototype-looking valid identifiers", () => {
  const nodes=Object.create(null);
  nodes.constructor={accept:{to:"done"},finish:{to:"done"}};
  nodes.done={};
  assert.equal(analyzeMachine({start:"constructor",nodes}).transitionCount,2);
  assert.deepEqual(analyzeMachine({start:"constructor",nodes}).unreachableFromStart,[]);
});
test("sorts reports independently of declaration order without mutating frozen inputs", () => {
  const edge=Object.freeze({to:"done"});
  const a=Object.freeze({start:"draft",nodes:Object.freeze({
    draft:Object.freeze({finish:edge}),done:Object.freeze({}),orphan:Object.freeze({})
  })});
  const b={start:"draft",nodes:{orphan:{},done:{},draft:{finish:{to:"done"}}}};
  assert.deepEqual(analyzeMachine(a),analyzeMachine(b));
  assert.deepEqual(analyzeMachine(a).unreachableFromStart,["orphan"]);
});
test("validates malformed machines and preserves the existing state bound", () => {
  for(const machine of [null,{}, {start:"a",nodes:{a:{bad:{to:"absent"}}}},
    {start:"a",nodes:{a:{bad:{to:"a",require:{field:"ok",nonempty:false}}}}}])
    assert.throws(()=>analyzeMachine(machine),FlowFault);
  const nodes=Object.fromEntries(Array.from({length:32},(_,i)=>["state_"+i,{}]));
  assert.equal(analyzeMachine({start:"state_0",nodes}).stateCount,32);
  nodes.state_32={};
  assert.throws(()=>analyzeMachine({start:"state_0",nodes}),FlowFault);
});
