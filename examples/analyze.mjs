// Original fictional workflow; this prints graph diagnostics, not event outcomes.
import {analyzeMachine} from "../src/analyze.mjs";
const machine = {start:"draft",nodes:{
  draft:{review:{to:"review",require:{field:"subject",nonempty:true}},
         retry:{to:"retry"}},
  review:{finish:{to:"done"}},
  retry:{again:{to:"retry"}},
  done:{},
  unused:{finish:{to:"done"}}
}};
console.log(JSON.stringify(analyzeMachine(machine),null,2));
