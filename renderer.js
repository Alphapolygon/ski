import { lightMap } from './light.js'

export function surface(w,h) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  return ctx
}

const shader = `
struct Out {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) tint: vec3f
}
@vertex fn vertex(@builtin(vertex_index) i:u32,
                  @location(0) rect:vec4f, @location(1) tint:vec3f) -> Out {
  let uv=vec2f(f32(i&1u),f32(i>>1u));
  let p=rect.xy+uv*rect.zw;
  return Out(vec4f(p*vec2f(2,-2)+vec2f(-1,1),0,1),uv,tint);
}
@group(0) @binding(0) var tex:texture_2d<f32>;
@group(0) @binding(1) var samp:sampler;
@fragment fn pixel(data:Out)->@location(0) vec4f {
  return vec4f(textureSample(tex,samp,data.uv).rgb*data.tint,1);
}`

// The world and UI share a pixel grid. Upload once, then draw all local
// lights as additive instances with one more draw, independent of screen DPI.
export function renderer(canvas) {
  const kernel=lightMap(), tinted=new Map()
  const data=new Float32Array(7*64)
  data.set([0,0,1,1,1,1,1])
  let count=1, gpu=null, screen=canvas, fallback=null
  const draw={
    ctx:surface(1,1),
    resize(w,h) {
      screen.width=w
      screen.height=h
      draw.ctx=surface(w,h)
      if(gpu) gpu.resize(w,h)
    },
    light(x,y,size,r,g,b) {
      if(count>=64) return
      const w=screen.width,h=screen.height
      if(size<=0||x+size/2<=0||x-size/2>=w||y+size/2<=0||y-size/2>=h) return
      data.set([(x-size/2)/w,(y-size/2)/h,size/w,size/h,r,g,b],7*count++)
    },
    present() {
      if(gpu) {
        try { gpu.present() } catch(error) { recover(error) }
      }
      if(!gpu) {
        fallback ||= screen.getContext('2d',{alpha:false})
        fallback.drawImage(draw.ctx.canvas,0,0)
        fallback.globalCompositeOperation='lighter'
        for(let i=7;i<count*7;i+=7) {
          const color='rgb('+[4,5,6].map(k=>Math.round(data[i+k]*255)).join(',')+')'
          if(!tinted.has(color)) {
            const c=surface(32,32)
            c.drawImage(kernel,0,0)
            c.globalCompositeOperation='multiply'
            c.fillStyle=color
            c.fillRect(0,0,32,32)
            tinted.set(color,c.canvas)
          }
          fallback.drawImage(tinted.get(color),data[i]*screen.width,data[i+1]*screen.height,
            data[i+2]*screen.width,data[i+3]*screen.height)
        }
        fallback.globalCompositeOperation='source-over'
      }
      count=1
    }
  }
  function swap(mode) {
    const next=screen.cloneNode()
    next.dataset.renderer=mode
    screen.replaceWith(next)
    screen=next
    fallback=null
  }
  async function init() {
    const adapter=await navigator.gpu?.requestAdapter({powerPreference:'low-power'})
    if(!adapter) return
    const device=await adapter.requestDevice()
    const format=navigator.gpu.getPreferredCanvasFormat()
    const module=device.createShaderModule({code:shader})
    const add={operation:'add',srcFactor:'one',dstFactor:'one'}
    const pipeline=await device.createRenderPipelineAsync({
      layout:'auto',
      vertex:{module,entryPoint:'vertex',buffers:[{arrayStride:28,stepMode:'instance',
        attributes:[{format:'float32x4',offset:0,shaderLocation:0},{format:'float32x3',offset:16,shaderLocation:1}]}]},
      fragment:{module,entryPoint:'pixel',targets:[{format,blend:{color:add,alpha:add}}]},
      primitive:{topology:'triangle-strip'}
    })
    const buffer=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})
    function texture(width,height,filter) {
      const tex=device.createTexture({size:[width,height],format:'rgba8unorm',
        usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT})
      const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
        {binding:0,resource:tex.createView()},
        {binding:1,resource:device.createSampler({magFilter:filter,minFilter:filter})}
      ]})
      return {tex,group,upload:source=>device.queue.copyExternalImageToTexture({source},{texture:tex},[width,height])}
    }
    const glow=texture(32,32,'linear')
    glow.upload(kernel)
    let scene
    swap('webgpu')
    const ctx=screen.getContext('webgpu')
    ctx.configure({device,format,alphaMode:'opaque'})
    gpu={
      resize(w,h) {
        scene?.tex.destroy()
        scene=texture(w,h,'nearest')
      },
      present() {
        scene.upload(draw.ctx.canvas)
        device.queue.writeBuffer(buffer,0,data,0,count*7)
        const encoder=device.createCommandEncoder()
        const pass=encoder.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),
          clearValue:[0,0,0,1],loadOp:'clear',storeOp:'store'}]})
        pass.setPipeline(pipeline)
        pass.setVertexBuffer(0,buffer)
        pass.setBindGroup(0,scene.group)
        pass.draw(4)
        if(count>1) {
          pass.setBindGroup(0,glow.group)
          pass.draw(4,count-1,0,1)
        }
        pass.end()
        device.queue.submit([encoder.finish()])
      }
    }
    gpu.resize(screen.width,screen.height)
    device.lost.then(recover)
  }
  function recover(error) {
    console.warn('Using 2D compositor',error)
    gpu=null
    swap('canvas')
  }
  canvas.dataset.renderer='canvas'
  init().catch(recover)
  return draw
}

