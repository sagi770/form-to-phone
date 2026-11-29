import type { Values } from '../../engine/types'

/**
 * An invented signature for samples: a scribble that can be seen, so that its place on a document can
 * be looked at. Any form with a signature field may use it in its own sample.
 */
export const SAMPLE_SIGNATURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAARwAAAA2CAYAAAAVtCYEAAACwklEQVR42u3d0W3jMBBFUdFIAdtGqgxSZdpIB9kvA0GQXVmWSA5nzgXyGVskh5ePlky3DcC2bdv25/Xt69n//fx4b3pwH50EojkhGvIhHGC4ZEiHcIApsiEewgF2RXNGDj1fm3CARLK5Ugaj3odwgMKikXYIB2QzNW1IO4QDomnVr2cmN+UJsunL/9535B0zCQcoliKqpx0JB2Qj7Ug4wBnZrJAWVr52CQdks9iE/dd1Zk46Es7kyF9tD9+zT1fuv2ztIZxJRfT58d7OrlhEVGNyVpCOQg6QbMjHpKzSPsJZSDaVxVPpA9bM0iGcQUXzaMEcEVUV6VR8diWrdAgnmHBMurrJpoJ03BZfhL0Hxu5/ZJN7zFcfYwlngXTzbNG5TSzpEA7hDJXOagVaPdVklw7hLCqcMwKKWqiOccgvY8JJuBKttOVyOl4tIRvM5KtP5AlNNvWSTvveCAN8fZKIfhZLROGow7x9135evMG+ZrsStS+jSIdsci4iu8Jx+zG/ZPbaE0U46i6/vG8ZHy6asW26/+mx/f4km3gL5dAtlRXn+IBleqhuVFvc9ta/TcytNylGjzPRqN9fhVNdOpUmRoSvX5DN+Fqe3ee3Ry4o+2c6e198NDGulY3Pu/oT9bzkQz9ZUeWwowqi6ZFwpBpp52nhZJdO9URztv0OClPrlwsnq3Rsn8bEa6JR9/f3vb/+08derlhMRDNOOGSz7pj32F4fEk4G6ZBNX+kQjMXmkRppV1xk5GIjGv2GONJpmYvQpAFiCahlnMhEA8SUT8s0qR3oBMyVzd4c6/awV6RjNYkGuC69nJlPbUQDZn0xkGxAKmOFMkQ4o1OGR+hBKPNSShjh9EwcFX78DVghpYQSzlUGztTJQKaUElI4I8RDMJBSCKerdEgGUgrhdB0kkoGUQjiAlEIqh3jRBQChAFgk4eBx/gLvzJjwkQKmBQAAAABJRU5ErkJggg=='

export const exampleSample: Values = {
  fullName: 'דנה לדוגמה',
  mobile: '0521234567',
  email: 'dana@example.org',
  workshopDate: '2026-12-15',
  session: 'evening',
  topics: ['automation', 'other'],
  otherTopic: 'טפסים שממלאים מהטלפון',
  notes: 'אשמח לקבל את החומרים מראש.\nמגיעה עם מחשב נייד.',
  attendedBefore: 'no',
  needsParking: 'yes',
  terms: 'yes',
  signature: SAMPLE_SIGNATURE,
  signedOn: '2026-11-29',
}
