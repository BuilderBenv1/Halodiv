import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const alt = 'HDC, the Halo Divisional Championship: the online league of European competitive Halo'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

async function dataUri(file, type) {
  const bytes = await readFile(join(process.cwd(), 'public', file))
  return `data:${type};base64,${bytes.toString('base64')}`
}

export default async function OpengraphImage() {
  const [backdrop, wordmark] = await Promise.all([
    dataUri('hdc-backdrop.jpg', 'image/jpeg'),
    dataUri('hdc-wordmark.png', 'image/png'),
  ])

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#0A0E12' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={backdrop} width={1200} height={675} alt="" style={{ position: 'absolute', top: -22, left: 0, opacity: 0.55 }} />
        <div style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, display: 'flex', background: 'linear-gradient(90deg, rgba(10,14,18,0.96) 0%, rgba(10,14,18,0.86) 48%, rgba(10,14,18,0.25) 100%)' }} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 72, width: 860 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wordmark} width={300} height={127} alt="" />
          <div style={{ display: 'flex', fontSize: 60, fontWeight: 700, color: '#E6EDF3', lineHeight: 1.08, marginTop: 34 }}>Halo Divisional Championship</div>
          <div style={{ display: 'flex', fontSize: 30, color: '#3DD6F5', marginTop: 22 }}>The online league of European competitive Halo</div>
          <div style={{ display: 'flex', fontSize: 23, color: "#C9D4DF", marginTop: 16 }}>Weekly 4v4 series · divisions by skill · every result on record</div>
          <div style={{ display: 'flex', fontSize: 26, color: '#F5A524', marginTop: 30 }}>halodc.co.uk</div>
        </div>
      </div>
    ),
    size,
  )
}
