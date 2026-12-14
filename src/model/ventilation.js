const iconAirColors={supply:'#00adc5',extract:'#26a047',hood:'#83924a'};

function iconAirExterior({ground,pipe,interior},data){
 const grille=id=>interior.group.getObjectByName('air-grille-'+id).userData.port;
 const intake=grille('intake'),exhaust=grille('exhaust'),hood=grille('hood');
 const z=data.levels.groundCeiling,trunk=z+.11;
 pipe(ground,'vent-intake',[intake,[.22,intake[1],intake[2]],[.22,intake[1],trunk],
  [3.8722,intake[1],trunk],[3.8722,6.981,trunk],[3.8722,6.981,z]],iconAirColors.supply,.089,{flowM3h:365});
 pipe(ground,'vent-exhaust',[[4.0474,6.839,z],[4.0474,6.839,trunk],[4.0474,exhaust[1],trunk],
  [.22,exhaust[1],trunk],[.22,exhaust[1],exhaust[2]],exhaust],iconAirColors.extract,.089,{flowM3h:365});
 // S03 reserves a separate channel below the slab. The island itself retains its recirculating plinth.
 const [left,,right,rear]=data.furniture.find(item=>item.id==='hob').box,x=(left+right)/2;
 pipe(ground,'vent-hood-reserve',[[x,rear,-.05],[x,rear,-.19],[1.18,rear,-.19],[1.18,hood[1],-.19],
  [.24,hood[1],-.19],[.24,hood[1],hood[2]],hood],iconAirColors.hood,.065,{reserve:true});
 for(const i of [1,2]){
  const end=side=>interior.group.getObjectByName('air-grille-g160-'+i+'-'+side).position.toArray();
  pipe(ground,'vent-garage-'+i,[end('inside'),end('outside')],iconAirColors.extract,.08,{passive:true});
 }
}

function iconAirDistribution({ground,upper,pipe,port,terminal,roof,shaft},data){
 const feed=data.levels.upper-.145,returnZ=data.levels.upper-.055,collector=data.levels.groundCeiling+.12;
 const supply=[5.55,7.44,feed],extract=[4.59,8.24,returnZ];
 pipe(ground,'vent-supply-manifold',[[5.45,6.865,2.55],[5.55,6.865,2.55],[5.55,6.865,feed],supply],
  iconAirColors.supply,.065);
 pipe(ground,'vent-extract-manifold',[[5.45,7.15,2.55],[5.78,7.15,2.55],[5.78,7.15,collector],
  [5.78,8.24,collector],[4.59,8.24,collector],extract],
  iconAirColors.extract,.065);
 const route=(id,points)=>{
  const [x,y]=port(id),z=points[0][2];
  terminal(ground,id,[...points,[x,y,z]]);
 };
 route('techniczne-nawiew',[supply]);
 route('bawialnia',[supply,[5.72,7.61,feed],[5.72,8.56,feed],[12.48,8.56,feed]]);
 route('gabinet',[supply,[5.61,7.77,feed],[5.61,8.69,feed],[13.87,8.69,feed]]);
 route('techniczne',[extract]);
 route('spizarnia',[extract,[4.39,8.03,returnZ],[4.39,7.55,returnZ]]);
 route('kuchnia',[extract,[3.64,8.24,returnZ],[3.64,8.66,returnZ]]);
 route('kuchnia-2',[extract,[4.46,8.48,returnZ]]);
 route('wiatrolap',[extract,[4.59,6.53,returnZ],[6.79,6.53,returnZ]]);
 pipe(ground,'vent-extract-header',[extract,shaft],iconAirColors.extract,.058);
 route('lazienka-dol',[shaft,[9.94,8.24,returnZ]]);
 const riser=(name,side,points)=>{
  const origin=side==='extract'?extract:supply;
  const [x,y]=points.at(-1);
  pipe(upper,'vent-riser-'+name,[origin,...points.map(([u,v])=>[u,v,origin[2]]),roof(x,y)],iconAirColors[side],.041);
 };
 riser('front','supply',[[.37,7.44],[.37,port('pokoj-1')[1]]]);
 riser('child','supply',[[4.99,7.70],[.37,7.70],[.37,port('pokoj-2')[1]]]);
 riser('living','supply',[[5.12,7.89],[4.07,7.89],[4.07,10.03],[.37,10.03]]);
 riser('suite','supply',[[5.44,7.77],[5.44,8.82],[12.77,8.82],[port('sypialnia')[0],12.34]]);
 riser('high','extract',[[4.76,8.45],[4.76,9.91],[.48,9.91]]);
}

function iconAirRoof({upper,pipe,port,terminal,roof,shaft},data){
 for(const id of ['pokoj-1','pokoj-2','sypialnia']){
  const [x,y]=port(id);
  terminal(upper,id,[id==='sypialnia'?roof(x,12.34):roof(.37,y),roof(x,y)]);
 }
 const y=port('salon')[1],branch=roof(port('salon')[0],y);
 pipe(upper,'vent-living-eave',[roof(.37,10.03),roof(.37,10.5),roof(.37,y),branch],iconAirColors.supply,.049);
 terminal(upper,'salon',[branch]);
 terminal(upper,'jadalnia',[branch,roof(4.25,y),roof(port('jadalnia')[0],y)]);
 const [highX,highY]=port('salon-gora');
 terminal(upper,'salon-gora',[roof(.48,9.91),roof(.48,highY),roof(highX,highY)]);
 const z=data.levels.upperCeiling+.102;
 // Stay inside the partition beside 1.3 until the ceiling over the corridor begins.
 const [wallX,wallY]=shaft,lane=5.14,junction=[lane,6.72,z];
 pipe(upper,'vent-extract-shaft',[shaft,[wallX,wallY,z],[wallX,7.80,z],[lane,7.80,z],junction],
  iconAirColors.extract,.058);
 terminal(upper,'lazienka-gora',[junction,[lane,4.69,z],[3.06,4.69,z]]);
 let prev=junction;
 for(const id of ['pralnia','lazienka-prywatna','garderoba']){
  const [x,y]=port(id),next=[x,y,z];
  pipe(upper,'vent-ceiling-'+id,[prev,next],iconAirColors.extract,.042);
  terminal(upper,id,[next]);
  prev=next;
 }
}

export function addVentilation193(THREE,indoorServices,interior,interiorData){
 const group=serviceGroup(THREE,indoorServices,'ventilation');
 const ground=serviceGroup(THREE,group,'ventilation-ground','ground');
 const upper=serviceGroup(THREE,group,'ventilation-upper','upper');
 const pipe=servicePen(THREE);
 const valve=id=>interior.group.getObjectByName('hrv-'+id+'-valve').userData;
 const disc=new THREE.CylinderGeometry(.098,.098,.018,20);
 const port=id=>valve(id).port;
 const roof=(x,y)=>[x,y,interior.navigation.ceilingHeight(interior.localToWorld([x,y]))+.14];
 const terminal=(level,id,points)=>{
  const {side,flowM3h,room,port}=valve(id);
  const branch=pipe(level,'vent-terminal-'+id,[...points,port],iconAirColors[side],.0375,{side,flowM3h,room,id});
  const mark=new THREE.Mesh(disc,branch.material);
  mark.name='vent-marker-'+id;
  mark.position.set(...port);
  mark.quaternion.copy(interior.group.getObjectByName('hrv-'+id+'-valve').quaternion);
  mark.renderOrder=branch.renderOrder+1;
  mark.raycast=branch.raycast;
  level.add(mark);
 };
 const shaft=[4.84,8.24,interiorData.levels.upper-.055];
 const layout={ground,upper,pipe,interior,terminal,port,roof,shaft};
 iconAirExterior(layout,interiorData);
 iconAirDistribution(layout,interiorData);
 iconAirRoof(layout,interiorData);
 return group;
}
