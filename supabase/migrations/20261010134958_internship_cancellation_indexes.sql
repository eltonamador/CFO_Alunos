create index internship_cancellation_items_shift
  on public.internship_cancellation_request_items(shift_id);
create index internship_cancellation_items_student
  on public.internship_cancellation_request_items(expected_student_id);
create index internship_cancellation_requests_requester
  on public.internship_cancellation_requests(requested_by);
create index internship_cancellation_requests_decider
  on public.internship_cancellation_requests(decided_by)
  where decided_by is not null;
