// Creator 3.8 candidate. Bind a Sprite, its touch surface and inspector buttons.
// The caller supplies the same session and monotonic millisecond clock as scene.js.
import { _decorator, Component, EventTouch, Node, Sprite, Label } from 'cc';
const { ccclass, property } = _decorator;
type Session = {
  dispatch(command:{at:number,type:string}):unknown;
  read():{inventory:{wheat:number,flour:number},workshops:{mill:{start:number}[]}};
};
@ccclass('MillProbe')
export class MillProbe extends Component {
  @property(Sprite) mill!: Sprite;
  @property(Label) label!: Label;
  private session?:Session;
  private time!:()=>number;
  private offset=0;
  bind(session:Session,time:()=>number){this.session=session;this.time=time;}
  onEnable(){this.node.on(Node.EventType.TOUCH_MOVE,this.pan,this);}
  onDisable(){this.node.off(Node.EventType.TOUCH_MOVE,this.pan,this);}
  pan(e:EventTouch){
    const d=e.getUIDelta(),n=this.mill.node,p=n.position;
    n.setPosition(Math.max(-280,Math.min(280,p.x+d.x)),Math.max(-85,Math.min(85,p.y+d.y)),0);
  }
  zoom(factor:number){
    const n=this.mill.node,z=Math.max(.65,Math.min(1.5,n.scale.x*factor));
    n.setScale(z,z,1);
  }
  enlarge(){this.zoom(1.15);}
  shrink(){this.zoom(1/1.15);}
  make(){this.send('flour');}
  away(){this.offset+=15000;this.send('resume');}
  private send(type:string){this.session?.dispatch({at:this.time()+this.offset,type});}
  update(){
    if(!this.session)return;
    const first=this.session.read().workshops.mill[0];
    if(first&&first.start+6000<=this.time()+this.offset)this.send('resume');
    const {inventory,workshops}=this.session.read();
    this.label.string='麦 '+inventory.wheat+'  粉 '+inventory.flour+'  排队 '+workshops.mill.length;
  }
}
