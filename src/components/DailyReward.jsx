import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { todayStr } from '../lib/dates'

const BURST = ['⭐', '✨', '🎉', '⭐', '✨', '🎊', '⭐', '✨', '🎉', '⭐', '✨', '🎊']
const DIST = [130, 150, 120, 160, 125, 145, 135, 155, 120, 150, 130, 140]
const BDAY_BURST = [...BURST, '🎈', '🎁', '💛', '🎂']
const BDAY_DIST = [...DIST, 150, 130, 160, 140]

const ribbon = {
  left: '50%',
  marginLeft: -12,
  width: 24,
  background: 'var(--yellow)',
  borderLeft: '3px solid var(--line)',
  borderRight: '3px solid var(--line)',
}

function GiftBox({ open, reduceMotion }) {
  const wobble = !open && !reduceMotion
  return (
    <motion.div
      className="relative"
      style={{ width: 160, height: 170 }}
      animate={wobble ? { rotate: [0, -5, 5, -5, 5, 0] } : { rotate: 0 }}
      transition={
        wobble ? { duration: 0.7, repeat: Infinity, repeatDelay: 1.1 } : { duration: 0.2 }
      }
    >
      <div
        className="absolute"
        style={{
          left: 16,
          bottom: 0,
          width: 128,
          height: 100,
          background: 'var(--pink)',
          border: '3px solid var(--line)',
          borderRadius: '0 0 16px 16px',
          boxShadow: '4px 4px 0 var(--shadow)',
        }}
      >
        <div className="absolute inset-y-0" style={ribbon} />
      </div>

      <motion.div
        className="absolute"
        style={{
          left: 6,
          top: 34,
          width: 148,
          height: 40,
          background: 'var(--orange)',
          border: '3px solid var(--line)',
          borderRadius: 12,
          boxShadow: '4px 4px 0 var(--shadow)',
        }}
        animate={
          open
            ? reduceMotion
              ? { opacity: 0 }
              : { y: -110, x: -30, rotate: -28, opacity: 0 }
            : { y: 0, x: 0, rotate: 0, opacity: 1 }
        }
        transition={{ duration: 0.55, ease: 'easeOut' }}
      >
        <div className="absolute inset-y-0" style={ribbon} />
        <div className="absolute text-4xl" style={{ left: '50%', top: -34, marginLeft: -20 }}>
          🎀
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function DailyReward({ onFinished }) {
  const { profile, refreshProfile } = useAuth()
  const reduceMotion = useReducedMotion()
  const [reward, setReward] = useState(null)
  const [stage, setStage] = useState('closed') // birthday only: closed | opening | open
  const checkedDay = useRef(null)
  const finished = useRef(false)

  const isBday = reward?.kind === 'birthday'

  const signalDone = useCallback(() => {
    if (finished.current) return
    finished.current = true
    onFinished?.()
  }, [onFinished])

  const claim = useCallback(async () => {
    const day = todayStr()
    if (checkedDay.current === day) return
    checkedDay.current = day // also acts as an "in flight" guard

    const { data, error } = await supabase.rpc('claim_daily_login')
    if (error) {
      checkedDay.current = null // allow a retry next time the app is opened
      signalDone()
      return
    }
    if (data?.awarded) {
      setStage('closed')
      setReward(data)
      refreshProfile()
    } else {
      signalDone()
    }
  }, [refreshProfile, signalDone])

  useEffect(() => {
    claim()
    // Covers the app staying open in the background overnight
    const onVisible = () => {
      if (document.visibilityState === 'visible') claim()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [claim])

  const dismiss = useCallback(() => {
    setReward(null)
    setStage('closed')
    signalDone()
  }, [signalDone])

  // Daily bonus: closes by itself
  useEffect(() => {
    if (!reward || isBday) return
    const t = setTimeout(dismiss, 2800)
    return () => clearTimeout(t)
  }, [reward, isBday, dismiss])

  // Birthday bonus: opening -> open, then closes by itself after a while
  useEffect(() => {
    if (!isBday) return
    if (stage === 'opening') {
      const t = setTimeout(() => setStage('open'), reduceMotion ? 150 : 700)
      return () => clearTimeout(t)
    }
    if (stage === 'open') {
      const t = setTimeout(dismiss, 6000)
      return () => clearTimeout(t)
    }
  }, [isBday, stage, dismiss, reduceMotion])

  const openGift = () => setStage((s) => (s === 'closed' ? 'opening' : s))

  function onOverlayClick() {
    if (!isBday) return dismiss()
    if (stage === 'closed') openGift()
    else if (stage === 'open') dismiss()
  }

  return (
    <AnimatePresence>
      {reward && (
        <motion.div
          key="reward"
          className="fixed inset-0 z-[60] grid place-items-center px-6"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onOverlayClick}
        >
          {isBday ? (
            <>
              {stage !== 'closed' && !reduceMotion && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <div className="relative h-0 w-0">
                    {BDAY_BURST.map((emoji, i) => {
                      const angle = (i / BDAY_BURST.length) * Math.PI * 2
                      return (
                        <motion.span
                          key={i}
                          className="absolute -ml-3 -mt-3 text-2xl"
                          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
                          animate={{
                            x: Math.cos(angle) * BDAY_DIST[i],
                            y: Math.sin(angle) * BDAY_DIST[i],
                            opacity: 0,
                            scale: 1.3,
                            rotate: i % 2 ? 200 : -200,
                          }}
                          transition={{ duration: 1.2, delay: 0.15, ease: 'easeOut' }}
                        >
                          {emoji}
                        </motion.span>
                      )
                    })}
                  </div>
                </div>
              )}

              {stage !== 'open' ? (
                <div className="flex flex-col items-center gap-4 text-center">
                  <button
                    type="button"
                    aria-label="Open your birthday gift"
                    onClick={(e) => {
                      e.stopPropagation()
                      openGift()
                    }}
                  >
                    <GiftBox open={stage === 'opening'} reduceMotion={reduceMotion} />
                  </button>
                  {stage === 'closed' && (
                    <div style={{ color: '#fff' }}>
                      <div className="text-xl font-bold">A gift for you, {profile?.name} 🎁</div>
                      <div className="text-sm font-medium opacity-80">Tap to open</div>
                    </div>
                  )}
                </div>
              ) : (
                <motion.div
                  className="card px-9 py-6 text-center"
                  style={{ background: 'var(--yellow)', color: 'var(--on-pastel)' }}
                  initial={{ scale: 0.3, rotate: -8, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                >
                  <div className="text-5xl">🎂</div>
                  <div className="mt-2 text-lg font-bold">Happy Birthday, {profile?.name}!</div>
                  <motion.div
                    className="text-5xl font-bold"
                    initial={{ scale: 0.5 }}
                    animate={{ scale: [0.5, 1.3, 1] }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                  >
                    +{reward.xp} XP
                  </motion.div>
                  <div className="mt-1 text-sm font-medium">
                    Birthday bonus · Total: ⭐ {reward.points}
                  </div>
                  <div className="mt-3 text-xs font-medium opacity-70">Tap anywhere to close</div>
                </motion.div>
              )}
            </>
          ) : (
            <div className="relative">
              {!reduceMotion &&
                BURST.map((emoji, i) => {
                  const angle = (i / BURST.length) * Math.PI * 2
                  return (
                    <motion.span
                      key={i}
                      className="pointer-events-none absolute left-1/2 top-1/2 -ml-3 -mt-3 text-2xl"
                      initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
                      animate={{
                        x: Math.cos(angle) * DIST[i],
                        y: Math.sin(angle) * DIST[i],
                        opacity: 0,
                        scale: 1.2,
                        rotate: i % 2 ? 180 : -180,
                      }}
                      transition={{ duration: 1.1, delay: 0.25, ease: 'easeOut' }}
                    >
                      {emoji}
                    </motion.span>
                  )
                })}

              <motion.div
                className="card px-10 py-6 text-center"
                style={{ background: 'var(--yellow)', color: 'var(--on-pastel)' }}
                initial={{ scale: 0.3, rotate: -8, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              >
                <div className="text-5xl">🎁</div>
                <div className="mt-2 text-lg font-bold">Daily login bonus!</div>
                <motion.div
                  className="text-5xl font-bold"
                  initial={{ scale: 0.5 }}
                  animate={{ scale: [0.5, 1.3, 1] }}
                  transition={{ delay: 0.3, duration: 0.5 }}
                >
                  +{reward.xp} XP
                </motion.div>
                <div className="mt-1 text-sm font-medium">
                  Total: ⭐ {reward.points} · see you tomorrow ✨
                </div>
              </motion.div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}