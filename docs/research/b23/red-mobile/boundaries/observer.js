// Read the real featured canvas and its committed data attributes in the browser's own animation frames.
(() => {
  const target = new URL(location.href).searchParams.get('pet');
  const old = [], next = [], events = [];
  window.boundaryArmed = new URL(location.href).searchParams.get('armed') !== 'manual';
  let first = null, second = null, key = '', count = 0, visibleSamples = 0, skippedWhileHidden = false;
  const snapshots = () => [...old, ...next];
  window.boundaryState = () => ({first,second,old:old.length,next:next.length,count,visibleSamples,skippedWhileHidden,events});
  window.markAction = (action) => events.push({action,time:performance.now(),count,first,second});
  window.takeBoundary = () => snapshots().map(({canvas,...entry})=>({...entry,png:canvas.toDataURL('image/png').split(',')[1]}));
  function sample(now) {
    if (next.length === 2) return;
    const h = document.querySelector('.feature-painting'), c=h?.querySelector('canvas'), rect=c?.getBoundingClientRect();
    const candidate = window.boundaryArmed && h?.dataset.id===target && h.dataset.clip && h.dataset.frame!==undefined &&
                      h.getAttribute('aria-busy')==='false' && !document.hidden;
    const visible = rect && rect.bottom>0 && rect.top<innerHeight && rect.right>0 && rect.left<innerWidth;
    if(candidate && !visible && first)skippedWhileHidden=true;
    if(candidate && visible) {
      const {clip,frame,stage,direction} = h.dataset;
      const signature=[clip,frame,stage??'',direction??''].join('/');
      visibleSamples++;
      if(signature!==key) {
        key=signature;count++;
        if(first===null)first=clip;
        if(second===null&&clip!==first)second=clip;
        if(second!==null&&clip!==second){events.push({action:'third-clip-before-two-next-frames',clip,time:now});return;}
        const snapshot = document.createElement('canvas');snapshot.width=c.width;snapshot.height=c.height;
        snapshot.getContext('2d').drawImage(c,0,0);
        const entry={clip,frame:Number(frame),stage:stage??null,direction:direction??null,time:now,ordinal:count,
                     width:c.width,height:c.height,css:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},canvas:snapshot};
        if(second!==null)next.push(entry);else{old.push(entry);if(old.length>2)old.shift();}
      }
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
})();
