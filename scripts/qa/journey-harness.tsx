// Local integration test entry. Not imported by index.html or packaged as a web asset.
import React,{useCallback,useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/dm-sans/400.css';import '@fontsource/dm-sans/700.css';import '@fontsource/dm-serif-display/400.css';
import {JourneyHub,JourneyWallet,type JourneyTab} from '../../src/components/JourneyHub';
import {JourneyContext} from '../../src/ui/Journey';
import {LanguageProvider,LanguagePicker} from '../../src/ui/Language';
import {PieceSetProvider,usePieceSet} from '../../src/ui/PieceSetContext';
import {TajBackdrop} from '../../src/components/TajCourtyard';
import '../../src/components/opening-hall.css';
import {OpeningRepertoire} from '../../src/components/OpeningRepertoire';
import {createInitialProgress} from '../../src/domain/progress';
import '../../src/styles.css';import '../../src/ui/taj-courtyard.css';import '../../src/ui/wood-courtyard.css';import '../../src/ui/court-shell.css';
function Test(){
  const params=new URLSearchParams(location.search),uid=params.has('new')?'test-browser-new':'test-browser';
  const [lesson,setLesson]=useState('');
  const [view,setView]=useState({state:null,rows:[],serverNow:Date.now()}),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[tab,setTab]=useState<JourneyTab>('sefer');
  const {choosePieceSet}=usePieceSet();
  const action=useCallback(async(action,body={})=>{setBusy(true);setError('');const r=await fetch('/api/journey',{method:'POST',headers:{Authorization:'Bearer '+uid,'Content-Type':'application/json'},body:JSON.stringify({action,requestId:crypto.randomUUID(),...body})});const d=await r.json();setBusy(false);if(!r.ok){setError(d.error);return false;}setView(d);setMessage(d.message||'');return true;},[uid]);
  const refresh=useCallback(()=>action('sync'),[action]);
  useEffect(()=>{void refresh();},[refresh]);
  useEffect(()=>{if(view.state)choosePieceSet(view.state.selectedSet);},[view.state?.selectedSet]);
  return <JourneyContext.Provider value={{...view,busy,error,message,action,refresh}}><div className="app palace-site taj-site"><TajBackdrop/><header style={{display:'flex',alignItems:'center',gap:16,justifyContent:'space-between',flexWrap:'wrap',padding:15}}><h2>ChessMahal</h2><LanguagePicker/><JourneyWallet onOpen={setTab}/></header>{params.has('repertoire')?<main className="opening-hall" style={{maxWidth:950,margin:'auto'}}><section className="opening-hall__repertoire"><OpeningRepertoire progress={createInitialProgress()} onVariation={setLesson}/><p data-testid="opened-lesson">{lesson}</p></section></main>:<JourneyHub initialTab={tab} onLearn={id=>setLesson(id??'hall')} onDaily={()=>{}}/>}</div></JourneyContext.Provider>;
}
document.body.classList.add('wood-courtyard');createRoot(document.getElementById('root')!).render(<LanguageProvider><PieceSetProvider><Test/></PieceSetProvider></LanguageProvider>);
