/**
 * Counts of actual against predicted classes. Each cell is shaded by its share of the row, so a
 * rare class is as easy to read as a common one.
 */
export function ConfusionMatrix({ classes, matrix }: { classes: string[]; matrix: number[][] }) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Confusion matrix">
      <table
        className="confusion"
        aria-label="Actual classes (rows) against predicted classes (columns)"
      >
        <thead>
          <tr>
            <th scope="col" className="corner">
              Actual ↓ Predicted →
            </th>
            {classes.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0) || 1;
            return (
              <tr key={classes[i]}>
                <th scope="row">{classes[i]}</th>
                {row.map((n, j) => (
                  <td
                    key={classes[j]}
                    className={i === j ? 'right' : 'wrong'}
                    style={{ ['--share' as string]: String(n / total) }}
                    title={`${n} of ${total} rows that are really "${classes[i]}" were called "${classes[j]}"`}
                  >
                    {n}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
