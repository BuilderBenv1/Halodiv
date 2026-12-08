import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const alt = 'Halo Divisional Championship: the online league of European competitive Halo'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), 'public', 'logo.png'))
  const src = `data:image/png;base64,${logo.toString('base64')}`

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', background: '#0A0E12', padding: 72, borderLeft: '16px solid #3DD6F5' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', fontSize: 26, letterSpacing: 5, color: '#3DD6F5', textTransform: 'uppercase' }}>European competitive Halo · online league</div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 82, fontWeight: 700, color: '#E6EDF3', lineHeight: 1.05, marginTop: 20 }}>
            <span>Halo Divisional</span>
            <span>Championship</span>
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#93A1B2', marginTop: 28 }}>Weekly 4v4 series · divisions by skill · every result on record</div>
          <div style={{ display: 'flex', fontSize: 28, color: '#F5A524', marginTop: 36 }}>halodc.co.uk</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={340} height={340} alt="" />
      </div>
    ),
    size,
  )
}
