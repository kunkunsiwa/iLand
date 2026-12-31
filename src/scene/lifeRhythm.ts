import type { Place } from './lifeRoutes'
import type { TimeOfDay } from './sky'

export type Pastime='feed'|'push'|'flowers'|'stroll'|'rest'
export type Outing={
  tasks:[Pastime,Pastime]
  linger:[number,number]
  focus:number
  meet:Place
}

const choose=<T>(list:readonly T[])=>list[Math.floor(Math.random()*list.length)]
const duration=(seconds:number)=>seconds+Math.random()*4

// Alternate places, not just animation clips. Draw without replacement so the
// same pair of independent activities can't dominate a short visit.
export function lifeRhythm(){
  const options=['pond','flowers','nap','fish'] as const
  let remaining:typeof options[number][]=[]
  let last:typeof options[number]|undefined
  const key='iland.lastOpening'
  try{
    const saved=localStorage.getItem(key)
    last=options.find(p=>p===saved)
  }catch{/* Storage is optional in private and offline viewers. */}
  let opening=true
  let girlNaps=Math.random()<.5
  let sharedLeft=0
  let lastMeal=''
  function outing():Outing{
    if(!remaining.length)remaining=[...options]
    const kind=choose(remaining.filter(v=>v!==last))
    remaining.splice(remaining.indexOf(kind),1)
    last=kind
    if(opening){
      opening=false
      try{localStorage.setItem(key,kind)}catch{/* Continue in memory. */}
    }
    sharedLeft=Math.random()<.45?2:1
    if(kind==='pond')return {
      tasks:['feed','push'],linger:[duration(10),duration(6)],focus:0,meet:'push',
    }
    if(kind==='fish')return {
      tasks:['feed','stroll'],linger:[duration(6),duration(3)],focus:0,meet:'feed',
    }
    if(kind==='flowers')return {
      tasks:[Math.random()<.5?'feed':'stroll','flowers'],linger:[duration(5),duration(7)],
      focus:0,meet:'pat',
    }
    girlNaps=!girlNaps
    return {
      tasks:girlNaps?['stroll','rest']:['rest','stroll'],
      linger:girlNaps?[duration(5),duration(14)]:[duration(14),duration(5)],
      focus:girlNaps?0:1,meet:'hold',
    }
  }
  function mealWindow(now:Date){
    const minutes=now.getHours()*60+now.getMinutes()
    const slot=minutes>=690&&minutes<780?'lunch':minutes>=1080&&minutes<1170?'dinner':''
    return slot?now.toDateString()+slot:''
  }
  function hungry(now=new Date()){
    const slot=mealWindow(now)
    return !!slot&&lastMeal!==slot
  }
  function ate(){lastMeal=mealWindow(new Date())}
  function after(at:Place,time:TimeOfDay,rain:boolean):Place|Outing{
    if(rain)return at==='sofa'?'rest':'sofa'
    // Finish a meal with a walk, even when a new solo outing is due.
    if(at==='meal')return 'stroll'
    if(time==='day'&&hungry())return 'meal'
    if(time==='day'&&sharedLeft--<=0)return outing()
    const choices:readonly Place[]=time==='night'?['stars','sofa','rest']:
      time==='twilight'?['stars','pat','hug','sofa']:
      time==='sunset'?['stroll','hold','pat','hug','sofa']:
      at==='push'?['swing','hug','pat','stars']:
      at==='hold'?['feed','stroll','hug']:
      at==='pat'||at==='hug'?['stars','swing','hug','stroll']:
      ['hold','feed','sofa','stroll','stars','hug']
    return choose(choices.filter(p=>p!==at))
  }
  return {outing,after,ate}
}
