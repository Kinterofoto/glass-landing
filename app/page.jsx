import GlassScene from './GlassScene'

export default function Home() {
  return (
    <>
      <GlassScene />
      <div className="grain" />

      <div className="ui">
        <header>
          <div className="col-a">
            <h1>3D Shapes</h1>
            <p>3D design isn’t about aesthetics — it’s about building visual logic. Every polygon, curve, and texture tells a story in space.</p>
          </div>
          <div className="col-b">
            <h2>Unroot</h2>
            <p>Texture work can elevate a basic model into something that feels real, tactile, and alive.</p>
          </div>
          <div className="col-c">
            <h2>Cinema 4D <span className="plus">+</span> Redshift</h2>
            <p>The future of design is dimensional. Flat is no longer enough — people want to step into your ideas.</p>
          </div>
          <div className="free">Free</div>
        </header>
        <div className="hint">scroll · touch the glass</div>
      </div>

      <div className="runway">
        <div className="panel"><span id="caption">Light doesn’t pass through glass. It negotiates with it — bending, splitting, scattering into color.</span></div>
      </div>

      <footer>
        <span>ephemeral © 2026</span>
        <span>rendered live · WebGL</span>
      </footer>
    </>
  )
}
