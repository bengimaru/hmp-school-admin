const RESOURCE = "hmp-school-admin";
let viewId: number | null = null;
let viewReady = false;
function openConsole(): void {
  if (viewId === null) {
    viewId = Web.createView("fw://resources/hmp-school-admin/web/index.html",{visible:false,focus:false});
    Web.on(viewId,"school:ready",() => { viewReady = true; Events.emitServer("hmp-school-admin:request",{action:"state"}); });
    Web.on(viewId,"school:request",(payload:unknown) => Events.emitServer("hmp-school-admin:request",payload));
    Web.on(viewId,"school:close",() => {
      if (viewId !== null) { Web.hideView(viewId); Web.focusView(viewId,false); }
    });
  }
  Web.showView(viewId);
  Web.focusView(viewId,true);
  if (viewReady) Events.emitServer("hmp-school-admin:request",{action:"state"});
}
Events.on("hmp-school-admin:open",(_payload:unknown) => openConsole());
Events.on("hmp-school-admin:state",(payload:unknown) => {
  if (viewId !== null) Web.emit(viewId,"school:state",payload);
});
Events.on("hmp-school-admin:notice",(payload:unknown) => {
  if (viewId !== null) Web.emit(viewId,"school:notice",payload);
});
Events.on("resourceStop",(name?:string) => {
  if ((!name || name === RESOURCE) && viewId !== null) { Web.destroyView(viewId); viewId = null; viewReady = false; }
});
