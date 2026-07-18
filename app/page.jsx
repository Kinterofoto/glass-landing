import GlassScene from './GlassScene'

export default function Home() {
  return (
    <>
      <GlassScene />
      <div className="grain" />

      <div className="ui">
        <div className="hint">scroll · touch the glass</div>
      </div>

      <div className="runway" />
    </>
  )
}
