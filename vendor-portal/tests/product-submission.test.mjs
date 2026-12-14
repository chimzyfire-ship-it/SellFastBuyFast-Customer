import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const start = source.indexOf("  if (form.id === 'product-form')");
const end = source.indexOf('  // Return Decision Form', start);
const specificationsStart = source.indexOf('function parseProductSpecifications(');
const specificationsEnd = source.indexOf('\nfunction renderAddProductView()', specificationsStart);
for (const intent of ['draft', 'review']) test('Product Studio preserves details and saves the requested intent ' + intent, async () => {
  const values = {
    title:'shoes', categoryId:'gardening-tools-id', brand:'sellfast', sku:'', priceNaira:'3445567', availableQuantity:'1',
    description:'Lightweight everyday shoes with a flexible sole and a comfortable fit.', imageUrl:'https://storage.invalid/cover.png',
    weightKg:'', dimensionsCm:'', careInstructions:'keep dry', bullet1:'Flexible sole', bullet2:'Everyday comfort',
    specificationsText:'Material: Canvas\nClosure: Lace-up',
  };
  const elements = Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));

  const requests=[];
  const state={productDraft:{media:[
    {mediaUrl:'https://storage.invalid/cover.png',mediaType:'image'},
    {mediaUrl:'https://storage.invalid/side.png',mediaType:'image'},
  ]}, categories:[], merchant:{id:'merchant'}, products:[]};
  const context=vm.createContext({state,event:{submitter:{value:intent}},form:{id:'product-form',elements,querySelectorAll:()=>[]},
    FormData:class { *[Symbol.iterator](){yield* Object.entries(values);} },
    showNotice(){},render(){},isMediaUrlValid:()=>true,console,
    performServerAction:async (_key,operation)=>operation(),
    api:async(path,options)=>{requests.push({path,...options});return {id:'product',status:'draft'};},
  });
  await vm.runInContext(`(async()=>{${source.slice(specificationsStart,specificationsEnd)}${source.slice(start,end)}})()`,context);
  assert.equal(requests.length,intent === 'review' ? 2 : 1,state.formError);
  assert.equal(requests[0].body.categoryId, 'gardening-tools-id');
  assert.equal(requests[0].body.weightKg,null);
  assert.equal(requests[0].body.dimensionsCm,'');
  assert.equal(requests[0].body.variants[0].priceMinor,344556700);
  assert.match(requests[0].body.description,/Lightweight everyday shoes/);
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0].body.highlights)),['Flexible sole','Everyday comfort']);
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0].body.specifications)),{Material:'Canvas',Closure:'Lace-up','Care instructions':'keep dry'});
  assert.equal(requests[0].body.media.length,2);
  if (intent === 'review') assert.equal(requests[1].path,'/v1/catalog-management/products/product/submit');
  assert.equal(state.activeView,'catalogue');
});
