<script setup lang="ts">
import { ref } from 'vue'
import type { TimeOfDay } from '../scene/sky'
import Icon from './IslandIcon.vue'

const props=defineProps<{
  time:TimeOfDay; rain:boolean; view:string; orbit:boolean; landscape:boolean
  music:boolean; ambient:boolean; volume:number; busy:boolean; error:string
}>()
const emit=defineEmits<{
  time:[value:TimeOfDay]; rain:[]; sound:[kind:'music'|'ambient']; volume:[value:number]
  navigate:[action:'walk'|'orbit'|'house'|'dinner'|'reset']; hide:[]; landscape:[]
}>()
const sections=[
  {id:'scene',name:'环境'},{id:'view',name:'镜头'},{id:'audio',name:'声音'},
] as const
const section=ref<typeof sections[number]['id']>('scene')
const modes=[
  {id:'day',label:'白天'},{id:'sunset',label:'夕阳'},
  {id:'twilight',label:'暮光月夜'},{id:'night',label:'夜晚'},
] as const
const channels=[{id:'music',label:'背景音乐',icon:'music'},{id:'ambient',label:'环境音',icon:'wind'}] as const
</script>
<template>
  <section id="island-menu" class="panel island-menu" aria-label="岛屿菜单">
    <div class="menu-sections" role="group" aria-label="菜单分类">
      <button v-for="s in sections" :key="s.id" type="button" :aria-pressed="section===s.id"
        @click="section=s.id">{{ s.name }}</button>
    </div>
    <div v-if="section==='scene'" class="menu-body">
      <div class="times" role="group" aria-label="场景时间">
        <button v-for="option in modes" :key="option.id" type="button" :aria-pressed="time===option.id"
          class="time-button" @click="emit('time',option.id)">
          <span :class="['sky-sample',option.id]"><Icon :name="option.id"/></span>{{ option.label }}
        </button>
      </div>
      <button class="menu-row rain-button" type="button" role="switch" :aria-checked="rain" @click="emit('rain')">
        <Icon name="rain"/>细雨<span class="switch-track" aria-hidden="true"/>
      </button>
    </div>
    <div v-else-if="section==='view'" class="menu-body">
      <button class="menu-row walk-button" type="button" @click="emit('navigate','walk')">
        <Icon name="walk"/>{{ view==='walk'?'退出漫游':'第一人称' }}
      </button>
      <button class="menu-row" type="button" @click="emit('navigate','house')">
        <Icon name="house"/>{{ view==='cottage'?'离开小屋':'看小屋' }}
      </button>
      <button class="menu-row dinner-button" type="button" @click="emit('navigate','dinner')">
        <Icon name="dinner"/>{{ view==='dinner'?'结束晚餐':'烛光晚餐' }}
      </button>
      <button v-if="view!=='walk'&&view!=='swing'" class="menu-row" type="button" role="switch"
        :aria-checked="orbit" @click="emit('navigate','orbit')">
        <Icon name="orbit"/>环绕<span class="switch-track" aria-hidden="true"/>
      </button>
      <button class="menu-row reset" type="button" @click="emit('navigate','reset')">
        <Icon name="reset"/>重置镜头
      </button>
    </div>
    <div v-else class="menu-body">
      <button v-for="ch in channels" :key="ch.id" class="menu-row" type="button" role="switch"
        :aria-checked="props[ch.id]" :disabled="busy" @click="emit('sound',ch.id)">
        <Icon :name="ch.icon"/>{{ ch.label }}<span class="switch-track" aria-hidden="true"/>
      </button>
      <label for="volume" class="menu-row"><Icon name="sound"/>音量<output>{{ volume }}%</output></label>
      <input id="volume" :value="volume" type="range" min="0" max="100" aria-label="音量"
        @input="emit('volume',($event.target as HTMLInputElement).valueAsNumber)"/>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <div class="menu-display">
      <button type="button" class="menu-row landscape-toggle" :aria-pressed="landscape" @click="emit('landscape')">
        <Icon :name="landscape?'shrink':'expand'"/>{{ landscape?'退出全屏':'横屏全屏' }}
      </button>
      <button type="button" class="menu-row hide-ui" title="轻点画面恢复" @click="emit('hide')">
        <Icon name="hide"/>隐藏界面
      </button>
    </div>
  </section>
</template>
