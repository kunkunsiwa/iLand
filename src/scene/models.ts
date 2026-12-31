import {
  AnimationMixer, Box3, Color, Group, ImageLoader, MathUtils, Mesh, MeshStandardMaterial, Object3D, Vector3,
} from 'three'
import type { AnimationAction, AnimationClip } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { disposeTree } from './resources'

type Triple = readonly [number, number, number]
export type ModelKind = 'island' | 'house' | 'sakura' | 'table' | 'dinner' | 'rabbit' | 'swing' | 'lantern' | 'garden' | 'decoration'

interface MaterialOptions {
  tint?: string
  roughness?: number
  metalness?: number
}
export interface ModelAsset {
  url: string
  compactUrl?: string
  detailMaps?: Partial<Record<'map'|'normalMap',string>>
  offset?: Triple
  rotation?: Triple
  scale?: number | Triple
  fitHeight?: number
  material?: MaterialOptions
  clips?: Record<string, string>
  restingClip?: string
}
export interface ModelSpec {
  id: string
  kind: ModelKind
  position?: Triple
  rotation?: Triple
  scale?: number | Triple
  anchors?: Record<string, Triple>
  asset?: ModelAsset
}
export interface Placeholder {
  object: Object3D
  update?: (delta: number, time: number, state: string) => void
}
type Factory = () => Placeholder
export type ModelStatus = 'empty' | 'placeholder' | 'loading' | 'asset'

export class ModelSlot {
  readonly root = new Group()
  status: ModelStatus = 'empty'
  lastError: unknown
  private generation = 0
  private current?: Object3D
  private placeholder?: Placeholder
  private mixer?: AnimationMixer
  private clips = new Map<string, AnimationClip>()
  private actions?: AnimationAction
  private state = ''
  private asset?: ModelAsset
  private detailMaps?: ModelAsset['detailMaps']

  constructor(readonly spec: ModelSpec, private factory: Factory, private loader: GLTFLoader) {
    this.root.name = spec.id
    this.root.position.fromArray(spec.position ?? [0,0,0])
    this.root.rotation.set(...(spec.rotation ?? [0,0,0]))
    if (typeof spec.scale === 'number') this.root.scale.setScalar(spec.scale)
    else if (spec.scale) this.root.scale.fromArray(spec.scale)
  }

  anchor(name: string, target = new Vector3()) {
    const position = this.spec.anchors?.[name]
    if (!position) throw new Error('Missing model anchor: '+this.spec.id+'/'+name)
    return this.root.localToWorld(target.fromArray(position))
  }

  async load(asset: ModelAsset|null|undefined = this.spec.asset, progress?: (fraction:number)=>void): Promise<ModelStatus> {
    const generation = ++this.generation
    if(this.status!=='placeholder'){
      this.clearCurrent()
      this.placeholder = this.factory()
      this.current = this.placeholder.object
      this.root.add(this.current)
    }
    this.lastError = undefined
    this.status = asset ? 'loading' : 'placeholder'
    if (!asset) return this.status

    let pending: Object3D | undefined
    try {
      const report=(e:ProgressEvent)=>{
        if(generation===this.generation&&e.total)progress?.(Math.min(1,e.loaded/e.total))
      }
      let details = asset.compactUrl && MeshoptDecoder.supported ? asset.detailMaps : undefined
      const gltf = asset.compactUrl && MeshoptDecoder.supported
        ? await this.loader.loadAsync(asset.compactUrl,report).catch(error=>{
            if(generation!==this.generation)throw error
            details=undefined
            return this.loader.loadAsync(asset.url,report)
          })
        : await this.loader.loadAsync(asset.url,report)
      pending = gltf.scene
      if (generation !== this.generation) {
        disposeTree(pending)
        return this.status
      }
      const content = new Group()
      content.add(pending)
      content.rotation.set(...(asset.rotation ?? [0,0,0]))
      if (asset.fitHeight) {
        const height = new Box3().setFromObject(content).getSize(new Vector3()).y
        if (height > 0) content.scale.setScalar(asset.fitHeight / height)
      }
      if (typeof asset.scale === 'number') content.scale.multiplyScalar(asset.scale)
      else if (asset.scale) content.scale.multiply(new Vector3(...asset.scale))
      content.position.fromArray(asset.offset ?? [0,0,0])
      const options = asset.material
      const adjusted = new Set<MeshStandardMaterial>()
      content.traverse((object) => {
        if (!(object instanceof Mesh)) return
        object.castShadow = object.receiveShadow = true
        if (!options) return
        for (const material of [object.material].flat()) {
          if (!(material instanceof MeshStandardMaterial) || adjusted.has(material)) continue
          adjusted.add(material)
          if (options.tint) material.color.multiply(new Color(options.tint))
          if (options.roughness !== undefined) material.roughness = MathUtils.clamp(options.roughness,0,1)
          if (options.metalness !== undefined) material.metalness = MathUtils.clamp(options.metalness,0,1)
        }
      })
      this.clearCurrent()
      this.current = content
      this.root.add(content)
      this.asset = asset
      this.detailMaps = details
      this.mixer = new AnimationMixer(gltf.scene)
      for (const clip of gltf.animations) this.clips.set(clip.name,clip)
      this.status = 'asset'
      this.play(this.state)
    } catch (error) {
      if (pending && this.current !== pending && !this.current?.getObjectById(pending.id)) disposeTree(pending)
      if (generation === this.generation) {
        this.lastError = error
        if (!this.placeholder) {
          this.clearCurrent()
          this.placeholder = this.factory()
          this.current = this.placeholder.object
          this.root.add(this.current)
        }
        this.status = 'placeholder'
      }
    }
    return this.status
  }

  // Replace only the atlas pixels. UVs, collision data and live shader hooks stay intact.
  loadDetails() {
    const maps=this.detailMaps,content=this.current
    if(!content||!maps)return
    this.detailMaps=undefined
    const generation=this.generation
    const images=new ImageLoader()
    for(const key of ['map','normalMap'] as const){
      const url=maps[key]
      if(!url)continue
      images.load(url,image=>{
        if(this.generation!==generation||content!==this.current)return
        content.traverse(object=>{
          if(!(object instanceof Mesh))return
          for(const material of [object.material].flat()){
            if(!(material instanceof MeshStandardMaterial))continue
            const texture=material[key]
            if(!texture||texture.image===image)continue
            const previous=texture.image
            texture.dispose()
            texture.image=image
            texture.needsUpdate=true
            if(typeof ImageBitmap!=='undefined'&&previous instanceof ImageBitmap)previous.close()
          }
        })
      },undefined,()=>{/* The embedded texture remains usable offline. */})
    }
  }

  play(state: string) {
    this.state = state
    if (!this.mixer) return
    const name = this.asset?.clips?.[state] ?? (state || this.asset?.restingClip)
    const clip = (name && this.clips.get(name)) || (this.asset?.restingClip && this.clips.get(this.asset.restingClip))
    if (!clip) return
    const action = this.mixer.clipAction(clip)
    if (action === this.actions) return
    this.actions?.fadeOut(.2)
    this.actions = action.reset().fadeIn(.2).play()
  }

  stop() {
    this.state = ''
    this.mixer?.stopAllAction()
    this.actions = undefined
  }

  update(delta: number, time: number) {
    this.placeholder?.update?.(delta,time,this.state)
    this.mixer?.update(delta)
  }

  unload() {
    ++this.generation
    this.clearCurrent()
    this.status = 'empty'
    this.lastError = undefined
  }

  private clearCurrent() {
    if (this.mixer) {
      this.mixer.stopAllAction()
      this.mixer.uncacheRoot(this.mixer.getRoot())
    }
    if (this.current) disposeTree(this.current)
    this.current = this.placeholder = this.mixer = this.actions = this.asset = undefined
    this.detailMaps = undefined
    this.clips.clear()
  }
}

export class ModelRegistry {
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  private readonly slots = new Map<string, ModelSlot>()

  constructor(private group: Group, private factories: Record<ModelKind, Factory>) {}

  create(spec: ModelSpec) {
    if (this.slots.has(spec.id)) throw new Error('Repeated model id: '+spec.id)
    const slot = new ModelSlot(spec,this.factories[spec.kind],this.loader)
    this.slots.set(spec.id,slot)
    this.group.add(slot.root)
    return slot
  }

  get(id: string) {
    const slot = this.slots.get(id)
    if (!slot) throw new Error('Unknown model: '+id)
    return slot
  }

  update(delta: number, time: number) {
    for (const slot of this.slots.values()) slot.update(delta,time)
  }

  dispose() {
    for (const slot of this.slots.values()) {
      slot.unload()
      slot.root.removeFromParent()
    }
    this.slots.clear()
  }
}
