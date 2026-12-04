-- Lesson grouping, "picture first" lessons, site settings (homepage film), and the V-Zone Start structure Vilma sent.
-- Safe to run once on the existing database (Supabase → SQL editor).

alter table public.lessons
  add column if not exists section text,
  add column if not exists section_note text,
  add column if not exists show_cover boolean not null default false;

-- Simple key/value settings editable by the instructor (homepage film link and caption).
create table if not exists public.site_settings (
  key text primary key,
  value text not null default ''
);
alter table public.site_settings enable row level security;
drop policy if exists "read site settings" on public.site_settings;
drop policy if exists "admin site settings" on public.site_settings;
create policy "read site settings" on public.site_settings for select using (true);
create policy "admin site settings" on public.site_settings for all using (is_admin()) with check (is_admin());
grant select on public.site_settings to anon;
grant select, insert, update, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;

-- Access rule:
--  * Admin: everything.
--  * Before launch: any lesson marked "Free preview" can be watched, the rest stay locked.
--  * After launch: previews are open to everyone; the rest need enrolment and unlock in order.
--  * Lessons that have no video yet are skipped when checking "did you finish the previous one".
create or replace function public.can_watch(p_lesson uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare l lessons%rowtype; c courses%rowtype; prev uuid;
begin
  select * into l from lessons where id = p_lesson;
  if not found then return false; end if;
  select * into c from courses where id = l.course_id;
  if is_admin() then return true; end if;
  if l.is_preview then return true; end if;
  if c.launch_at is not null and c.launch_at > now() then return false; end if;
  if not is_enrolled(l.course_id) then return false; end if;
  select p.id into prev from lessons p
    where p.course_id = l.course_id and (p.position, p.created_at) < (l.position, l.created_at)
      and exists (select 1 from lesson_media m where m.lesson_id = p.id)
    order by p.position desc, p.created_at desc limit 1;
  if prev is null then return true; end if;
  return exists (select 1 from lesson_progress where user_id = auth.uid() and lesson_id = prev and completed);
end $$;

-- V-Zone Start structure (only when that program has no videos/lessons yet).
do $seed$
declare cid uuid;
begin
  select id into cid from public.courses where slug = 'v-zone-start';
  if cid is null or exists (select 1 from public.lessons where course_id = cid) then return; end if;
  insert into public.lessons (course_id, position, title, description, is_preview, show_cover, section, section_note) values
  (cid, 1, $d$Lesson 1 — Welcome to V-Zone Start$d$, $d$I celebrate you, and I am proud of you for choosing yourself and taking this step.

V-Zone Start is your foundation.

Foundation means learning how to bring your mind, body, breath, and energy into coherence—to work together as one, in one direction.

Because you are not separate pieces.

The way you think affects the way you breathe.
The way you breathe affects the way you move.
The way you move affects the way you feel.
The way you direct your attention and energy affects the way you experience yourself and everything you do.

Everything works together.

This is what we are going to practice in V-Zone Start.

You will learn how to approach your workout, how to be fully present inside it, how to direct your attention, how to observe your thoughts, how to use your breath, how to feel your muscles and movement, and how to recognize where your energy is going.

We are not training these things separately.

We are learning to use them together.

Every workout becomes a practice of awareness, presence, discipline, responsibility, consistency, and choice.

And what you practice here does not stop when the workout finishes. You are developing a way of operating that you carry with you—because the same mind, the same breath, the same body, the same energy, and the same choices are with you everywhere.

This is Life in Coherence.

And this is why we begin with the foundation.

Your First Exercise — The Commitment Letter

Before you continue to the next step, your first exercise is to make a clear commitment to yourself.

Take a piece of paper and write your commitment by hand:

“I commit to start and finish the V-Zone Start program. I take full responsibility for my choice, my commitment, my consistency, and my actions throughout this process.”

Under your commitment, write:

Full Name:
Date:
Signature:

Sign it.

Your signature matters because you are not simply thinking about doing something—you are making a decision and putting your name behind it.

Place your commitment letter somewhere you can clearly see it.

Come back to it. Read it. Remember the decision you made when you started.

There will be days when you feel motivated and days when you don't. Your commitment cannot depend only on how you feel in the moment.

You chose to begin.
You chose yourself.
Now take responsibility for that choice and own it.

Welcome to V-Zone Start.

Mind. Body. Breath. Energy. One.$d$, true, true, null, null),
  (cid, 2, $d$Lesson 2 — Tools$d$, $d$Throughout V-Zone Start, we will work with your own body weight and selected training equipment.

You will need:

- Dumbbells: 1–5 kg
- Resistance band
- Abs wheel
- Exercise mat
- Bottle of water for hydration

What matters is how you use these tools and how present you are throughout your training.

There are also important qualities I want you to bring into every workout:

Your willingness to learn.
Your curiosity.
Your positive attitude.
Your attention.
Your openness to new experiences.

Approach each workout with curiosity.

What will I learn today?
What will I discover about myself?
How will my body respond today?
What can I approach with greater awareness today?

Your body will not feel exactly the same every day. Learn to observe, listen, adjust, and stay present with what is happening now.

Come ready to learn—not only the exercises, but yourself through the exercises.$d$, true, false, null, null),
  (cid, 3, $d$Lesson 3 — Meditation$d$, $d$Meditation is a very powerful tool for mastering your relationship with yourself.

It cultivates awareness, mental clarity, emotional stability, and inner freedom.

Through meditation, you develop the ability to observe your thoughts, understand your emotions, connect with your body, and consciously choose how you respond to life.

This awareness extends into every aspect of your life — how you move, how you train, how you nourish your body, and how you direct your energy.

During training, you become more focused, precise, and connected to every movement. You develop a deeper mind-muscle connection, greater awareness of your breathing, and a stronger understanding of your body’s signals.

Your relationship with food becomes more conscious. You recognize your eating patterns, understand your body’s needs, and make choices that support your health, energy, and physical development.

Through this guided meditation, rooted in Vipassana practice, you cultivate presence, self-awareness, and equanimity.

Real strength is the ability to experience everything without losing your presence.

Because how you meet yourself is how you meet the world.

Make meditation a daily practice. Every morning, every evening, or both. Just like physical training, meditation is a lifelong commitment to your well-being and development.

Cultivate it. Practice it. Make it part of your lifestyle.

Meditation is one of the essential tools for building a strong foundation for living in coherence.$d$, false, false, null, null),
  (cid, 4, $d$Lesson 4 — Belief System$d$, $d$Your belief system shapes the way you think, feel, act, and experience life.

What you believe about yourself influences your decisions, your habits, your relationship with your body, and the results you create.

Many of your beliefs were formed long before you became conscious of them. They may come from your parents, your environment, society, or past experiences.

Through repetition, other people’s perceptions can become your own beliefs.

But how many of the beliefs you carry today are genuinely yours?

You are your own individual. You have the ability to develop your body, expand your potential, and consciously choose who you become.

Awareness allows you to distinguish between what you have been conditioned to believe and what you consciously choose to believe.

YOUR PRACTICE

1. Old Beliefs

Take a notebook and write down your current beliefs about yourself, your body, your abilities, and your potential.

Go deeper. Look beyond the surface.

What do you truly believe about yourself right now?

Where did these beliefs come from?

Are they genuinely yours, or have you accepted someone else’s perception of you as your truth?

Be completely honest with yourself. Observe without judgment.

2. New Beliefs

How do you want to see yourself?

What do you choose to believe about your body, your strength, your abilities, and your potential?

Who do you choose to become?

Write your new beliefs in the present tense. Write them consciously and with intention.

3. Embody Your New Beliefs

Writing new beliefs is only the first step. Transformation happens when your thoughts, emotions, decisions, and actions begin to reflect them.

Throughout your day — during training, while eating, and in every situation you encounter — bring awareness to the beliefs from which you are operating.

When you recognize an old belief, consciously choose a response that aligns with your new belief.

Think from it. Feel it. Act from it.

Through awareness, repetition, and consistent action, your new beliefs become familiar and begin to shape your way of being.

This is a daily practice. Every conscious choice is an opportunity to strengthen the beliefs you choose to live by.

Do not wait to become the person you want to be. Practice being that person today.

Your belief system is an essential part of building your foundation for living in coherence.$d$, false, false, null, null),
  (cid, 5, $d$Lesson 5 — Exercise Techniques$d$, null, false, false, $d$Lesson 5 — Exercise Techniques$d$, $d$All exercise technique videos.$d$),
  (cid, 6, $d$Phase 1 — Intro$d$, null, false, false, $d$Phase 1 — Foundation$d$, $d$Building awareness, posture, stability, breathing, and body connection.$d$),
  (cid, 7, $d$Workout 1 — Full Body Activation & Awareness$d$, null, false, false, $d$Phase 1 — Foundation$d$, $d$Building awareness, posture, stability, breathing, and body connection.$d$),
  (cid, 8, $d$Workout 2 — Lower Body Stability & Confidence$d$, null, false, false, $d$Phase 1 — Foundation$d$, $d$Building awareness, posture, stability, breathing, and body connection.$d$),
  (cid, 9, $d$Workout 3 — Upper Body Strength & Openness$d$, null, false, false, $d$Phase 1 — Foundation$d$, $d$Building awareness, posture, stability, breathing, and body connection.$d$),
  (cid, 10, $d$Workout 4 — Core Control & Inner Stability$d$, null, false, false, $d$Phase 1 — Foundation$d$, $d$Building awareness, posture, stability, breathing, and body connection.$d$),
  (cid, 11, $d$Phase 2 — Intro$d$, null, false, false, $d$Phase 2 — Discipline & Resilience$d$, $d$Building endurance, consistency, emotional strength, and mental focus.$d$),
  (cid, 12, $d$Workout 5 — Breath Under Pressure$d$, null, false, false, $d$Phase 2 — Discipline & Resilience$d$, $d$Building endurance, consistency, emotional strength, and mental focus.$d$),
  (cid, 13, $d$Workout 6 — Endurance & Emotional Resilience$d$, null, false, false, $d$Phase 2 — Discipline & Resilience$d$, $d$Building endurance, consistency, emotional strength, and mental focus.$d$),
  (cid, 14, $d$Workout 7 — Discipline in Motion$d$, null, false, false, $d$Phase 2 — Discipline & Resilience$d$, $d$Building endurance, consistency, emotional strength, and mental focus.$d$),
  (cid, 15, $d$Workout 8 — Silent Strength$d$, null, false, false, $d$Phase 2 — Discipline & Resilience$d$, $d$Building endurance, consistency, emotional strength, and mental focus.$d$),
  (cid, 16, $d$Phase 3 — Intro$d$, null, false, false, $d$Phase 3 — Identity Shift & Coherence$d$, $d$Rewiring habits, breaking old patterns, and aligning mind and body.$d$),
  (cid, 17, $d$Workout 9 — Breaking Limits & Old Patterns$d$, null, false, false, $d$Phase 3 — Identity Shift & Coherence$d$, $d$Rewiring habits, breaking old patterns, and aligning mind and body.$d$),
  (cid, 18, $d$Workout 10 — Mind-Muscle Connection$d$, null, false, false, $d$Phase 3 — Identity Shift & Coherence$d$, $d$Rewiring habits, breaking old patterns, and aligning mind and body.$d$),
  (cid, 19, $d$Workout 11 — Unshakable Strength$d$, null, false, false, $d$Phase 3 — Identity Shift & Coherence$d$, $d$Rewiring habits, breaking old patterns, and aligning mind and body.$d$),
  (cid, 20, $d$Workout 12 — Living in Coherence$d$, null, false, false, $d$Phase 3 — Identity Shift & Coherence$d$, $d$Rewiring habits, breaking old patterns, and aligning mind and body.$d$),
  (cid, 21, $d$Bonus Session — Freedom Through Movement$d$, null, false, false, $d$Bonus Session — Freedom Through Movement$d$, $d$Deep stretching, mobility, breathing, nervous system reset, and full-body release.$d$);
end
$seed$;
