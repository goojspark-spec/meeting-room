import { useEffect, useMemo, useState } from 'react'

const TEAMS = ['양산구매팀', '개발구매팀', '개발품질팀', '양상품질팀']
const STORAGE_KEY = 'meeting-room-reservations'

const today = () => {
  const d = new Date()
  const offset = d.getTimezoneOffset()
  return new Date(d.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

export default function App() {
  const [selectedDate, setSelectedDate] = useState(today())
  const [reservations, setReservations] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [] }
    catch { return [] }
  })
  const [form, setForm] = useState({ team: TEAMS[0], name: '', start: '09:00', end: '10:00', purpose: '' })
  const [message, setMessage] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations))
  }, [reservations])

  const dayReservations = useMemo(
    () => reservations.filter((r) => r.date === selectedDate).sort((a, b) => a.start.localeCompare(b.start)),
    [reservations, selectedDate],
  )

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setMessage('')
  }

  function reserve(event) {
    event.preventDefault()
    if (!form.name.trim() || !form.purpose.trim()) {
      setMessage('예약자와 회의 목적을 입력해 주세요.')
      return
    }
    if (form.start >= form.end) {
      setMessage('종료 시간은 시작 시간보다 늦어야 합니다.')
      return
    }

    const overlap = reservations.some((r) =>
      r.date === selectedDate && form.start < r.end && form.end > r.start,
    )
    if (overlap) {
      setMessage('선택한 시간대에 이미 예약이 있습니다.')
      return
    }

    setReservations((current) => [...current, {
      id: crypto.randomUUID(), date: selectedDate, ...form,
      name: form.name.trim(), purpose: form.purpose.trim(),
    }])
    setForm((current) => ({ ...current, name: '', purpose: '' }))
    setMessage('예약이 완료되었습니다.')
  }

  function cancelReservation(id) {
    if (window.confirm('이 예약을 취소할까요?')) {
      setReservations((current) => current.filter((r) => r.id !== id))
    }
  }

  return (
    <main className="app">
      <header>
        <div>
          <p className="eyebrow">14층 회의실</p>
          <h1>회의 예약</h1>
        </div>
        <div className="status"><span /> 예약 가능</div>
      </header>

      <section className="layout">
        <form className="card form-card" onSubmit={reserve}>
          <div className="card-title">
            <h2>예약하기</h2>
            <span>1회 1회의실</span>
          </div>

          <label>날짜
            <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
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

          {message && <p className={`message ${message.includes('완료') ? 'success' : 'error'}`}>{message}</p>}
          <button type="submit">예약하기</button>
        </form>

        <section className="card schedule-card">
          <div className="card-title">
            <div>
              <p className="eyebrow">일정</p>
              <h2>{selectedDate.replaceAll('-', '.')}</h2>
            </div>
            <span>{dayReservations.length}건 예약</span>
          </div>

          <div className="schedule">
            {dayReservations.length === 0 ? (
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
                <button className="cancel" type="button" onClick={() => cancelReservation(reservation.id)} aria-label="예약 취소">취소</button>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  )
}
