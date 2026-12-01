/** @param {Record<string, string>} schedule */
export function submissionDeadline(schedule) {
  return schedule.lateSubmissionsCloseAt ?? schedule.submissionsCloseAt;
}
