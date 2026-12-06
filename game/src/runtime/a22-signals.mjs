/* A22: retain the existing phase controller and reuse its heads and valid clearance states. */
export function createCrossingController(junction,logic){
 let request=false;let live=true;
 return {request(){if(!live)return false;request=true;return true;},
 sync(dt){if(!live)return;junction.update(dt);
  const {pedNS,pedEW}=junction.getSignalState();if(pedNS||pedEW)request=false;
 },
 get pending(){return request;},setPower(v){live=!!v;junction.setPower(live);if(!live)request=false;},
 serialize(){return {request,live,signal:junction.serialize()};},
 restore(s){request=!!s.request;live=!!s.live;junction.restore(s.signal);junction.setPower(live);}
 };
}
