// Same node graph for the Creator adapter and the isolated Engine 3.8 test.
function nodeCamera(Node){
  const root=new Node('camera'),node=new Node('mill');
  node.parent=root;
  return {
    root,node,
    set(x,y,z){
      root.setPosition(x,y,0);root.setScale(z,z,1);
      const m=node.worldMatrix;
      return [m.m00,m.m01,m.m04,m.m05,m.m12,m.m13];
    }
  };
}
if(typeof module!=='undefined')module.exports={nodeCamera};
