import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import ArtifactGallery from './trends/common/Gallery.jsx'
import { Section, Segmented } from './trends/common/ui.jsx'
import Pipeline from './methodology/Pipeline.jsx'
import Sources from './methodology/Sources.jsx'
import Documents from './methodology/Documents.jsx'

const STAGES = [
  { value: 'cleaning', label: 'Data cleaning', text: 'Checks on the official and news tables before any analysis: missing values, outliers, coverage by year.' },
  { value: 'spatial', label: 'Spatial', text: 'Placing incidents on the H3 hexagon grid, and how crime counts spread across space and time.' },
]

function Galleries() {
  const [stage, setStage] = useState('cleaning')
  const current = STAGES.find((s) => s.value === stage)
  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm text-slate-600">{current.text}</p>
        <Segmented label="Pipeline stage" value={stage} onChange={setStage} options={STAGES.map(({ value, label }) => ({ value, label }))} />
      </div>
      <ArtifactGallery key={stage} stage={stage} />
    </Card>
  )
}

/** Methodology: pipeline, data sources, supporting figures, and the decision records behind the build. */
export default function Methodology() {
  return (
    <>
      <PageHeader
        art="/atlas/civic-atlas-hero-960.webp"
        title="How it works"
        subtitle="Each step from headline to alert, what it is built on, and where it is still simple."
      />

      <Section id="pipeline" title="From headline to alert" className="mt-0">
        <Pipeline />
      </Section>

      <Section id="sources" title="Data sources">
        <Sources />
        <Disclaimer className="mt-2">
          News is recent but uneven across districts; official data is yearly and lags. They are shown side by side, never merged.
        </Disclaimer>
      </Section>

      <Section id="figures" title="Figures from the pipeline">
        <Galleries />
      </Section>

      <Section id="decisions" title="Decisions and reports">
        <Documents />
      </Section>
    </>
  )
}
