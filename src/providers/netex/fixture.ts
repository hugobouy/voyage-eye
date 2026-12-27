// Tiny NeTEx files for the tests, with only the elements we read.

export interface Entry {
  id: string;
  name?: string;
  line?: string;
  mode?: string;
  from?: string;
  bits?: string;
  /** Stop, arrival, departure: "-" when there is none, "00:10+1" on the next day. */
  calls: [stop: string, arrival: string, departure: string][];
}

/** Code, name, longitude, latitude. */
export type StopRow = [code: string, name: string, longitude: number, latitude: number];

export function netex(stops: StopRow[], entries: Entry[]): string {
  const each = (write: (entry: Entry) => string) => entries.map(write).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><PublicationDelivery xmlns="http://www.netex.org.uk/netex">
${each(
  ({ id, from = '2026-12-01', bits = '1'.repeat(31) }) => `<UicOperatingPeriod id="period:${id}">
    <FromDate>${from}T00:00:00</FromDate><ToDate>ignored</ToDate><ValidDayBits>${bits}</ValidDayBits>
  </UicOperatingPeriod>`,
)}
${each(
  ({ id }) => `<DayTypeAssignment id="assignment:${id}">
    <OperatingPeriodRef ref="period:${id}"/><DayTypeRef ref="days:${id}"/>
  </DayTypeAssignment>`,
)}
${each(
  ({ id, line = 'Frecciarossa', mode = 'rail' }) =>
    `<Line id="line:${id}"><Name>${line}</Name><TransportMode>${mode}</TransportMode></Line>`,
)}
${stops
  .map(
    ([code, name, longitude, latitude]) => `<ScheduledStopPoint id="stop:${code}"><Name>${name}</Name>
    <Location><Longitude>${longitude}</Longitude><Latitude>${latitude}</Latitude></Location>
    <PublicCode>${code}</PublicCode></ScheduledStopPoint>`,
  )
  .join('')}
${each(
  ({ id, calls }) => `<ServiceJourneyPattern id="pattern:${id}"><RouteView><LineRef ref="line:${id}"/></RouteView>
    ${calls
      .map(
        ([stop], i) => `<StopPointInJourneyPattern id="point:${id}:${i}" order="${i + 1}">
      <ScheduledStopPointRef ref="stop:${stop}"/><ForBoarding>${i < calls.length - 1}</ForBoarding>
    </StopPointInJourneyPattern>`,
      )
      .join('')}</ServiceJourneyPattern>`,
)}
${each(
  ({ id, name = '9544', calls }) => `<ServiceJourney id="${id}"><Name>${name}</Name>
    <dayTypes><DayTypeRef ref="days:${id}"/></dayTypes><ServiceJourneyPatternRef ref="pattern:${id}"/>
    ${calls
      .map(
        ([, arrival, departure], i) => `<TimetabledPassingTime id="time:${id}:${i}">
      <StopPointInJourneyPatternRef ref="point:${id}:${i}"/>${time('Arrival', arrival)}${time('Departure', departure)}
    </TimetabledPassingTime>`,
      )
      // Out of order, as in Italo's file.
      .reverse()
      .join('')}</ServiceJourney>`,
)}</PublicationDelivery>`;
}

function time(kind: 'Arrival' | 'Departure', value: string): string {
  if (value === '-') return '';
  const [clock, offset = '0'] = value.split('+');
  return `<${kind}Time>${clock}:00</${kind}Time><${kind}DayOffset>${offset}</${kind}DayOffset>`;
}
