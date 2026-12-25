'use client'

import { useRef, useState, useEffect } from 'react'
import { colors } from '../../lib/flower.mjs'
import { start } from '../../lib/scene.mjs'

const paths = {
  flower:
    'M12 19C7 15 7 9 12 3C17 9 17 15 12 19ZM12 19Q2 18 2 7Q6 8 8.5 11M12 19Q22 18 22 7Q18 8 15.5 11M3 17Q6 23 12 19Q18 23 21 17',
  download: 'M12 3V15 M7 10L12 15L17 10 M4 16V20H20V16',
  wind: 'M2 8H10a3 3 0 1 0-3-3M3 12h16a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l12 8-12 8Z',
  reset: 'M4 11a8 8 0 1 1 1 5M4 5v6h6',
  pencil: 'M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4',
  hide: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  show: 'M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6',
  close: 'M5 5l14 14M19 5L5 19',
}
function Icon({ id }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={id === 'pause' ? 3 : 1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[id]} />
    </svg>
  )
}
function Tool({ id, label, onClick, children, disabled = false }) {
  return (
    <button
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon id={id} />
      {children}
    </button>
  )
}

export default function Page() {
  const canvas = useRef(null),
    view = useRef(null),
    dialog = useRef(null)
  const [color, setColor] = useState(0),
    [wish, setWish] = useState('모두의 평안')
  const [wind, setWind] = useState(1),
    [paused, pause] = useState(false)
  const [hidden, hide] = useState(false),
    [ready, readySet] = useState(false)
  const [draft, edit] = useState(''),
    [saving, saveSet] = useState(false)
  const [error, fail] = useState('')
  useEffect(() => {
    let active
    try {
      active = start(canvas.current, {
        color: 0,
        wish: '모두의 평안',
        paused: false,
        wind: 1,
      })
      view.current = active
      readySet(true)
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) pause(true)
    } catch (e) {
      console.error(e)
      fail('3D 화면을 열 수 없어요. WebGL 설정을 확인해 주세요.')
    }
    const escape = (e) => {
      if (e.key === 'Escape') hide(false)
    }
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      active?.dispose()
      view.current = null
    }
  }, [])
  useEffect(() => {
    view.current?.set({ wind, color, wish, paused })
  }, [wind, color, wish, paused])
  async function save() {
    saveSet(true)
    try {
      await view.current.save()
    } catch (e) {
      console.error(e)
      fail('저장에 실패했어요. 다시 시도해 주세요.')
    } finally {
      saveSet(false)
    }
  }
  return (
    <main>
      <div className="sky" aria-hidden>
        <div className="moon" />
        <div className="hills" />
        {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
          <i key={key} className={'distant ' + key} />
        ))}
      </div>
      <canvas aria-label="연꽃등과 소원종이 3D 미리보기" ref={canvas} />
      {!hidden && (
        <header>
          <div className="brand">
            <Icon id="flower" />
            소원이 모이는 곳
          </div>
          <div className="topActions">
          <button onClick={() => {
            try { sessionStorage.setItem('gardenEditor', JSON.stringify({ color, wish })) } catch {}
            window.location.assign('/garden/index.html?from=studio')
          }}>소원의 하늘 ↗</button>
          {ready ? (
            <Tool
              id="download"
              label="현재 색과 소원으로 GLB 저장"
              disabled={saving}
              onClick={save}
            >
              {saving ? '저장 중' : 'GLB 저장'}
            </Tool>
          ) : (
            <a href="/lanel.glb" download>
              기본 GLB 저장
            </a>
          )}
          </div>
        </header>
      )}
      <div className="mode">
        <Tool
          id={hidden ? 'show' : 'hide'}
          label={hidden ? '조작 도구 표시' : '작품만 보기'}
          onClick={() => hide(!hidden)}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      {!hidden && ready && (
        <footer>
          <div className="bar">
            <div className="swatches" role="group" aria-label="연등 색상">
              {colors.map(([name, c], i) => (
                <button
                  key={c}
                  aria-pressed={color === i}
                  title={name}
                  aria-label={name}
                  style={{ '--color': c }}
                  onClick={() => setColor(i)}
                />
              ))}
            </div>
            <div className="motion">
              <label title="바람 세기">
                <Icon id="wind" />
                <input
                  type="range"
                  aria-label="바람 세기"
                  min="0"
                  max="2"
                  step=".05"
                  value={wind}
                  onChange={(e) => setWind(+e.target.value)}
                />
              </label>
              <Tool
                id={paused ? 'play' : 'pause'}
                label={paused ? '재생' : '일시 정지'}
                onClick={() => pause(!paused)}
              />
              <Tool
                id="reset"
                label="시점 초기화"
                onClick={() => view.current.reset()}
              />
            </div>
            <Tool
              id="pencil"
              label="소원 쓰기"
              onClick={() => {
                edit(wish)
                dialog.current.showModal()
              }}
            >
              소원 쓰기
            </Tool>
          </div>
          <div className="hint">
            드래그로 회전 <span>·</span> 스크롤 또는 두 손가락으로 확대
          </div>
        </footer>
      )}
      <dialog ref={dialog} aria-labelledby="wish-label">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setWish(draft.trim())
            dialog.current.close()
          }}
        >
          <div className="row">
            <h1 id="wish-label">연등에 담을 소원</h1>
            <button
              type="button"
              aria-label="닫기"
              onClick={() => dialog.current.close()}
            >
              <Icon id="close" />
            </button>
          </div>
          <input
            value={draft}
            aria-label="소원 문구"
            onChange={(e) => edit(e.target.value)}
            placeholder="어떤 소원을 빌고 싶나요?"
            maxLength={18}
          />
          <small>{draft.length} / 18</small>
          <button className="apply">소원 달기</button>
        </form>
      </dialog>
    </main>
  )
}
