export type ModalType = 'alert'|'confirm'|'form'|'custom';
export type Priority = 'critical'|'warning'|'info';
export type Alignment = 'center'|'left'|'right';
export type PositionMode = 'center'|'top'|'bottom'|'custom';
export interface PositionConfig{ position:PositionMode; alignment:Alignment; offset:{x:number,y:number}; responsive:boolean }
export type SizeMode = 'small'|'medium'|'large'|'fullscreen';
export interface SizeConfig{ mode:SizeMode; maxWidth?:number; maxHeight?:string }
export interface BehaviorConfig{ closeOnEsc:boolean; closeOnBackdropClick:boolean; lockBodyScroll:boolean; queue:boolean }
export interface AnimationPhase{ dur:number; ease:string; from:number; to:number }
export interface AnimationConfig{ enter:AnimationPhase; exit:AnimationPhase }
export interface A11yConfig{ role:'dialog'; labelledBy:string|null; describedBy:string|null }
export interface ModalConfig{ id:string; type:ModalType; priority:Priority; position:PositionConfig; size:SizeConfig; behavior:BehaviorConfig; animation:AnimationConfig; accessibility:A11yConfig }
export interface ModalPositionManagerAPI{
  setDefaults(d:Partial<ModalConfig>):void;
  registerModal(cfg:ModalConfig):void;
  open(id:string):void;
  close(id:string):void;
  update(id:string,partial:Partial<ModalConfig>):void;
  on(ev:'open'|'close',fn:(p:{id:string})=>void):void;
}
declare global{ interface Window{ ModalPositionManager: ModalPositionManagerAPI } }