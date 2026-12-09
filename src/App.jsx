import { useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from './lib/supabase.js'

const TEAMS = ['양산구매팀', '개발구매팀', '개발품질팀', '양상품질팀']

const today = () => {
  const d = new Date()
  const offset = d.getTimezoneOffset()
  return new Date(d.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

const fromRow = (row) => ({
  id: row.id,
  date: row.date,
  team: row.team,
  name: row.name,
  start: row.start_time.slice(0, 5),
  end: row.end_time.slice(0, 5),
  purpose: row.purpose,
  userId: row.user_id,
})

export default function App() {
  const [selectedDate, setSelectedDate] = useState(today())
  const [reservations, setReservations] = useState([])
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [loadingReservations, setLoadingReservations] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [form, setForm] = useState({ team: TEAMS[0], name: '', start: '09:00', end: '10:00', purpose: '' })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthMessage('로그인 상태를 확인하지 못했습니다. 페이지를 새로고침해 주세요.')
      setSession(data.session)
      setAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthMessage('')
      setMessage('')
      setAuthLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    async function loadReservations() {
      if (!active) return
      if (!supabase || !session) {
        setReservations([])
        setLoadingReservations(false)
        return
      }

      setLoadingReservations(true)
      const { data, error } = await supabase
        .from('reservations')
        .select('id,date,team,name,start_time,end_time,purpose,user_id')
        .eq('date', selectedDate)
        .order('start_time')

      if (!active) return
      if (error) {
        setReservations([])
        setMessage('예약 일정을 불러오지 못했습니다. Supabase 설정과 RLS를 확인해 주세요.')
      } else {
        setReservations(data.map(fromRow))
      }
      setLoadingReservations(false)
    }

    loadReservations()
    const channel = supabase && session
      ? supabase
        .channel(`reservations-${selectedDate}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'reservations',
        }, loadReservations)
        .subscribe()
      : null

    return () => {
      active = false
      if (channel) supabase.removeChannel(channel)
    }
  }, [session, selectedDate])

  const dayReservations = useMemo(
    () => reservations.filter((r) => r.date === selectedDate).sort((a, b) => a.start.localeCompare(b.start)),
    [reservations, selectedDate],
  )

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setMessage('')
  }

  async function signIn(event) {
    event.preventDefault()
    setAuthMessage('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setAuthMessage('로그인에 실패했습니다. 이메일과 비밀번호를 확인해 주세요.')
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setMessage('로그아웃하지 못했습니다. 다시 시도해 주세요.')
  }

  async function reserve(event) {
    event.preventDefault()
    if (!form.name.trim() || !form.purpose.trim()) {
      setMessage('예약자와 회의 목적을 입력해 주세요.')
      return
    }
    if (form.start >= form.end) {
      setMessage('종료 시간은 시작 시간보다 늦어야 합니다.')
      return
    }

    const overlap = dayReservations.some((r) => form.start < r.end && form.end > r.start)
    if (overlap) {
      setMessage('선택한 시간대에 이미 예약이 있습니다.')
      return
    }

    setSubmitting(true)
    setMessage('')
    const { data, error } = await supabase
      .from('reservations')
      .insert({
        date: selectedDate,
        team: form.team,
        name: form.name.trim(),
        start_time: form.start,
        end_time: form.end,
        purpose: form.purpose.trim(),
      })
      .select('id,date,team,name,start_time,end_time,purpose,user_id')
      .single()

    if (error) {
      setMessage(error.code === '23P01'
        ? '다른 구성원이 해당 시간대를 먼저 예약했습니다. 일정을 새로 확인해 주세요.'
        : '예약을 저장하지 못했습니다. 연결과 권한 설정을 확인해 주세요.')
    } else {
      setReservations((current) => [...current, fromRow(data)].sort((a, b) => a.start.localeCompare(b.start)))
      setForm((current) => ({ ...current, name: '', purpose: '' }))
      setMessage('예약이 완료되었습니다.')
    }
    setSubmitting(false)
  }

  async function cancelReservation(id) {
    if (!window.confirm('이 예약을 취소할까요?')) return

    const { data, error } = await supabase
      .from('reservations')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle()

    if (error || !data) {
      setMessage('예약을 취소하지 못했습니다. 본인이 만든 예약인지 확인해 주세요.')
      return
    }

    setReservations((current) => current.filter((reservation) => reservation.id !== id))
    setMessage('')
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="app">
        <header>
          <div>
            <p className="eyebrow">14층 회의실</p>
            <h1>회의 예약</h1>
          </div>
        </header>
        <section className="card auth-card">
          <h2>서비스 설정이 필요합니다</h2>
          <p>Supabase 프로젝트를 만들고 환경 변수에 Project URL과 publishable/anon key를 설정해 주세요.</p>
          <p>자세한 방법은 저장소의 README를 확인하세요. 관리자용 service role key는 사용하지 마세요.</p>
        </section>
      </main>
    )
  }

  if (authLoading) {
    return <main className="app auth-loading">로그인 정보를 확인하는 중입니다.</main>
  }

  if (!session) {
    return (
      <main className="app">
        <header>
          <div>
            <p className="eyebrow">14층 회의실</p>
            <h1>회의 예약</h1>
          </div>
        </header>
        <form className="card auth-card auth-form" onSubmit={signIn}>
          <div>
            <h2>팀 계정으로 로그인</h2>
            <p>관리자가 등록한 계정으로 로그인하면 팀의 예약 일정을 확인할 수 있습니다.</p>
          </div>
          <label>이메일
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>비밀번호
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {authMessage && <p className="message error" role="alert">{authMessage}</p>}
          <button type="submit">로그인</button>
        </form>
      </main>
    )
  }

  return (
    <main className="app">
      <header>
        <div>
          <p className="eyebrow">14층 회의실</p>
          <h1>회의 예약</h1>
        </div>
        <div className="header-actions">
          <div className="status"><span /> 팀 공유 예약</div>
          <button className="sign-out" type="button" onClick={signOut}>로그아웃</button>
        </div>
      </header>

      <section className="layout">
        <form className="card form-card" onSubmit={reserve}>
          <div className="card-title">
            <h2>예약하기</h2>
            <span>1회 1회의실</span>
          </div>

          <label>날짜
            <input type="date" value={selectedDate} onChange={(event) => {
              setSelectedDate(event.target.value)
              setMessage('')
            }} />
          </label>

          <label>팀명
            <select name="team" value={form.team} onChange={updateField}>
              {TEAMS.map((team) => <option key={team}>{team}</option>)}
            </select>
          </label>

          <label>예약자
            <input name="name" value={form.name} onChange={updateField} placeholder="이름을 입력하세요" />
          </label>

          <div className="time-row">
            <label>시작
              <input type="time" name="start" value={form.start} onChange={updateField} />
            </label>
            <label>종료
              <input type="time" name="end" value={form.end} onChange={updateField} />
            </label>
          </div>

          <label>회의 목적
            <textarea name="purpose" value={form.purpose} onChange={updateField} placeholder="회의 목적을 간단히 적어주세요" rows="3" />
          </label>

          {message && <p className={`message ${message.includes('완료') ? 'success' : 'error'}`} role="status">{message}</p>}
          <button type="submit" disabled={submitting || loadingReservations}>
            {submitting ? '저장 중...' : '예약하기'}
          </button>
        </form>

        <section className="card schedule-card">
          <div className="card-title">
            <div>
              <p className="eyebrow">일정</p>
              <h2>{selectedDate.replaceAll('-', '.')}</h2>
            </div>
            <span>{loadingReservations ? '불러오는 중' : `${dayReservations.length}건 예약`}</span>
          </div>

          <div className="schedule">
            {loadingReservations ? (
              <p className="empty">예약 일정을 불러오는 중입니다.</p>
            ) : dayReservations.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">＋</div>
                <p>예약된 회의가 없습니다</p>
              </div>
            ) : dayReservations.map((reservation) => (
              <article className="reservation" key={reservation.id}>
                <div className="team-dot" />
                <div className="reservation-main">
                  <div className="reservation-top">
                    <strong>{reservation.team}</strong>
                    <time>{reservation.start} — {reservation.end}</time>
                  </div>
                  <p>{reservation.purpose}</p>
                  <small>{reservation.name}</small>
                </div>
                {reservation.userId === session.user.id && (
                  <button
                    className="cancel"
                    type="button"
                    onClick={() => cancelReservation(reservation.id)}
                    aria-label="예약 취소"
                  >
                    취소
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  )
}
