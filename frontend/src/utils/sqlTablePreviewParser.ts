import type { ColumnSchemaDetail, VisualizationTableSnapshot } from '../types';

function stripSqlComments(sql: string): string {
  let out = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (!inSingle && !inDouble) {
      if (ch === '-' && next === '-') {
        while (i < sql.length && sql[i] !== '\n') i++;
        out += '\n';
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
        i++;
        continue;
      }
    }
    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    }
    out += ch;
  }
  return out;
}

function splitTopLevelCommas(body: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    const next = body[i + 1];
    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function extractBalancedParenContent(str: string, openParenIdx: number): { content: string; endIdx: number } | null {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = openParenIdx; i < str.length; i++) {
    const ch = str[i];
    const next = str[i + 1];
    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        i++;
        continue;
      }
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          return {
            content: str.slice(openParenIdx + 1, i),
            endIdx: i,
          };
        }
      }
    }
  }
  return null;
}

function parseSqlLiteralValue(raw: string): unknown {
  const s = raw.trim();
  if (/^null$/i.test(s)) return null;
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    return Number(s);
  }
  return s;
}

function extractCheckClauses(definition: string): string[] {
  const checks: string[] = [];
  const regex = /\bCHECK\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(definition)) !== null) {
    const parenIdx = definition.indexOf('(', m.index);
    const extracted = extractBalancedParenContent(definition, parenIdx);
    if (extracted) {
      checks.push(`CHECK (${extracted.content.trim()})`);
    }
  }
  return checks;
}

/**
 * Parses CREATE TABLE and INSERT INTO statements directly from editor SQL
 * so learners get an instant visual blueprint while typing before pressing Run.
 */
export function parseLiveTableBlueprints(sql: string): VisualizationTableSnapshot[] {
  const clean = stripSqlComments(sql);
  const tablesByName = new Map<string, VisualizationTableSnapshot>();

  const createRegex = /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\.)?["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\s*\(/gi;
  let match: RegExpExecArray | null;

  while ((match = createRegex.exec(clean)) !== null) {
    const tableName = match[2];
    const openIdx = clean.indexOf('(', match.index + match[0].length - 1);
    const block = extractBalancedParenContent(clean, openIdx);
    if (!block) continue;

    const items = splitTopLevelCommas(block.content);
    const columns: string[] = [];
    const columnDetails: ColumnSchemaDetail[] = [];
    const primaryKeys: string[] = [];
    const tableConstraints: string[] = [];
    const foreignKeys: { column: string; references_table: string; references_column: string }[] = [];

    for (const item of items) {
      const upper = item.toUpperCase();
      if (/^(CONSTRAINT|PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY)\b/i.test(upper)) {
        tableConstraints.push(item.replace(/\s+/g, ' ').trim());
        const pkMatch = item.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
        if (pkMatch) {
          pkMatch[1]
            .split(',')
            .map((c) => c.trim().replace(/["`]/g, ''))
            .forEach((pkCol) => {
              if (!primaryKeys.includes(pkCol)) primaryKeys.push(pkCol);
            });
        }
        continue;
      }

      const colMatch = item.match(/^["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\s+([\s\S]+)$/);
      if (!colMatch) continue;
      const colName = colMatch[1];
      const rest = colMatch[2].trim();

      // Extract data type up to first column constraint keyword
      const typeMatch = rest.match(
        /^([a-zA-Z][a-zA-Z0-9_ ]*?(?:\(\s*\d+(?:\s*,\s*\d+)?\s*\))?)(?=\s+(?:PRIMARY\s+KEY|NOT\s+NULL|NULL|UNIQUE|CHECK|DEFAULT|REFERENCES|GENERATED|COLLATE)\b|$)/i
      );
      const dataType = (typeMatch ? typeMatch[1] : rest.split(/\s+/)[0]).replace(/\s+/g, ' ').trim().toUpperCase();

      const isPk = /\bPRIMARY\s+KEY\b/i.test(rest);
      const isNotNull = isPk || /\bNOT\s+NULL\b/i.test(rest);
      const isUnique = /\bUNIQUE\b/i.test(rest);
      const checks = extractCheckClauses(rest);
      const defMatch = rest.match(/\bDEFAULT\s+([^\s,]+(?:\([^)]*\))?)/i);
      const fkMatch = rest.match(/\bREFERENCES\s+(?:[a-zA-Z_][a-zA-Z0-9_$]*\.)?["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\s*\(\s*["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\s*\)/i);

      if (isPk && !primaryKeys.includes(colName)) primaryKeys.push(colName);
      if (fkMatch) {
        foreignKeys.push({
          column: colName,
          references_table: fkMatch[1],
          references_column: fkMatch[2],
        });
      }

      columns.push(colName);
      columnDetails.push({
        name: colName,
        data_type: dataType,
        nullable: !isNotNull,
        default_value: defMatch ? defMatch[1] : null,
        is_primary_key: isPk,
        is_unique: isUnique,
        check_constraints: checks,
      });
    }

    // Reconcile table-level PRIMARY KEY constraints onto columnDetails
    for (const detail of columnDetails) {
      if (primaryKeys.includes(detail.name)) {
        detail.is_primary_key = true;
        detail.nullable = false;
      }
    }

    if (columns.length > 0) {
      tablesByName.set(tableName.toLowerCase(), {
        table_name: tableName,
        columns,
        rows: [],
        primary_keys: primaryKeys,
        foreign_keys: foreignKeys,
        column_details: columnDetails,
        table_constraints: tableConstraints,
      });
    }
  }

  // Parse INSERT INTO <table> [(cols)] VALUES (...), (...);
  const insertRegex = /\bINSERT\s+INTO\s+(?:["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\.)?["`]?([a-zA-Z_][a-zA-Z0-9_$]*)["`]?\s*(\([^)]*\))?\s*VALUES\s*/gi;
  while ((match = insertRegex.exec(clean)) !== null) {
    const tblName = match[2];
    const explicitColsRaw = match[3];
    let target = tablesByName.get(tblName.toLowerCase());

    const explicitCols = explicitColsRaw
      ? explicitColsRaw
          .slice(1, -1)
          .split(',')
          .map((c) => c.trim().replace(/["`]/g, ''))
          .filter(Boolean)
      : null;

    let cursor = match.index + match[0].length;
    while (cursor < clean.length) {
      while (cursor < clean.length && /\s/.test(clean[cursor])) cursor++;
      if (clean[cursor] !== '(') break;
      const tupleBlock = extractBalancedParenContent(clean, cursor);
      if (!tupleBlock) break;
      const rawVals = splitTopLevelCommas(tupleBlock.content).map(parseSqlLiteralValue);

      if (!target) {
        const inferredCols = explicitCols || rawVals.map((_, idx) => `col_${idx + 1}`);
        target = {
          table_name: tblName,
          columns: inferredCols,
          rows: [],
          primary_keys: [],
          foreign_keys: [],
          column_details: inferredCols.map((c) => ({
            name: c,
            data_type: 'UNKNOWN',
            nullable: true,
            is_primary_key: false,
            is_unique: false,
            check_constraints: [],
          })),
          table_constraints: [],
        };
        tablesByName.set(tblName.toLowerCase(), target);
      }

      if (explicitCols && explicitCols.length > 0) {
        const alignedRow = target.columns.map((col) => {
          const idx = explicitCols.findIndex((ec) => ec.toLowerCase() === col.toLowerCase());
          return idx >= 0 ? rawVals[idx] ?? null : null;
        });
        target.rows.push(alignedRow);
      } else {
        target.rows.push(rawVals);
      }

      cursor = tupleBlock.endIdx + 1;
      while (cursor < clean.length && /\s/.test(clean[cursor])) cursor++;
      if (clean[cursor] === ',') {
        cursor++;
        continue;
      }
      break;
    }
  }

  return Array.from(tablesByName.values());
}
