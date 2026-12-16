import assert from 'node:assert/strict';
import {graphLabel} from '../graph-label.js';

function graph(symbols,links=[],rings=[]){
 const atoms=symbols.map(el=>typeof el==='string'?{el}:el);
 const bonds=links.map(([a,b,order=1,cip])=>({a,b,order,cip}));
 return {atoms,bonds,rings};
}
const cycle=Array.from({length:6},(_,i)=>[i,(i+1)%6]);
const ring=graph([...'NCCNCC'],cycle);
assert.equal(graphLabel(ring),'1,4-diazacyclohexane');
assert.equal(graphLabel({...ring,rings:[[0,1,2,3,4,5]]}),graphLabel(ring));
const bridge=graph([...'CCCCCCC'],[...cycle,[1,6],[6,4]],[[0,1,2,3,4,5]]);
assert.equal(graphLabel(bridge),'bicyclo[2.2.1]heptane');
assert.equal(graphLabel(graph([...'CCCCCCCC'],[...cycle,[0,6],[0,7],[6,7]])),'spiro[2.5]octane');
assert.equal(graphLabel(graph([...'NCCNCCC'],[...cycle,[0,6]])),'1-methyl-1,4-diazacyclohexane');
const original=structuredClone(bridge);
assert.notEqual(graphLabel(bridge),graphLabel(graph([...'CCCCCCC'],[...cycle,[1,6],[6,3]],bridge.rings)));
assert.deepEqual(bridge,original);
const chain=graph([...'CCC'],[[0,1],[1,2]]);
assert.equal(graphLabel(chain),'propane');
assert.equal(graphLabel(graph([{el:'C',h:3},{el:'C',h:1},{el:'C',h:3},{el:'C',h:3}],[[0,1],[1,2],[1,3]])),
 '2-methylpropane');
assert.equal(graphLabel(graph([...'NCCNCCOC'],[...cycle,[0,6],[6,7]])),'1-methoxy-1,4-diazacyclohexane');
assert.equal(graphLabel(graph([...'CCCCCCO'],[...cycle,[0,6,2]])),'1-oxocyclohexane');
assert.equal(graphLabel(graph([...'CCCCCCO'],[...cycle,[4,6,2]])),'1-oxocyclohexane');
assert.equal(graphLabel(graph([...'CCCC'],[[0,1],[1,2],[2,3,3]])),'but-1-yne');
assert.equal(graphLabel(graph([...'CCCCC'],[[0,1,2],[1,2],[2,3,2],[3,4]])),'penta-1,3-diene');
assert.match(graphLabel(graph([{el:'G',number:120},{el:'C',iso:13},{el:'H',iso:2}],[[0,1],[1,2]])),/galileum.*carbon-13.*deuterium/);
assert.match(graphLabel(graph([{number:41,iso:119,charge:1},'N'],[[0,1]])),/columbium.*\(1\+\)/);
assert.match(graphLabel(graph([{el:'C',rad:1,h:3}])),/radical.*H3/);
assert.notEqual(graphLabel(graph([{el:'C',h:0}])),graphLabel(graph([{el:'C',h:4}])));
const copper=[{el:'Cu',charge:2}, {el:'N',h:3}];
assert.equal(graphLabel(graph(copper,[[1,0,17]])),graphLabel(graph(copper,[[1,0,9]])));
assert.match(graphLabel(graph(copper,[[1,0,17]])),/2→1.*1\(2\+\)/);
assert.notEqual(graphLabel(graph(copper,[[1,0,9]])),graphLabel(graph(copper,[[0,1,9]])));
const e=graph([...'CCCC'],[[0,1],[1,2,2,'E'],[2,3]]);
assert.equal(graphLabel(e),'(2E)-but-2-ene');
const r=graph(['F',{el:'C',cip:'R'},'Cl','Br','I'],[[0,1],[1,2],[1,3],[1,4]]);
assert.match(graphLabel(r),/2R/);
assert.match(graphLabel(graph(Array(12000).fill('C'),Array.from({length:11999},(_,i)=>[i,i+1]))),/12000-atom chain/);
for(const bad of [
 {},graph([]),graph(['C','C']),graph(['?']),graph([{number:235,el:'B'}]),graph(['H','H'],[[0,1,2]]),
 graph(['C','C'],[[0,1,4]]),graph(['C','N'],[[0,1],[1,0]]),graph(['C'],[[0,0]]),
 graph([{el:'C',h:5}]),graph([...'CCCCCC'],cycle.map(([a,b])=>[a,b,a?2:3])),
 graph([...'CCC'],[[0,1],[1,2]],[[0,1,2]])
])assert.equal(graphLabel(bad),null);
console.log('Locanted structure labels preserve ring links, isotope identities, radicals, charge, stereo and coordinate direction.');
