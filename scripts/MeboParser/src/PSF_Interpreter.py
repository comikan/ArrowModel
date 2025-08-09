# - directives starting with `!` (`!rule.doc: ...`, `!write`, `!rewrite ...`)
# - pseudo-attributes like `.psf="..."` and `.psf new`
# - variable assignment `var <name> = <expr>`
# - open(...) and simulated file handles
# - handle-style calls like `fp[close, 1]` -> calls method `close` with argument 1
# - `return: <expr>` which sets an interpreter-level return_value
# - `@doc` blocks (stored as documentation)
# - `defp <name>, <params...>` -> defines a function in the environment
# - `rmv var <name>` -> remove a variable
# - simple comma-separated expressions and bare statements

# Made by Gevolt, TheSourceGuy, and the creator of arrow, comikon. 

from typing import Any, Dict, List, Callable, Tuple
import re, json, textwrap

class SimHandle:
    def __init__(self, name, kind="file"):
        self.name = name
        self.kind = kind
        self.closed = False
        self.data = ""
    def close(self, *args):
        self.closed = True
        return f"{self.name} closed with args={args}"
    def read(self, *args):
        return f"contents_of({self.name})"
    def write(self, text):
        self.data += str(text)
        return f"wrote {len(str(text))} bytes to {self.name}"
    def __repr__(self):
        return f"<SimHandle {self.name} kind={self.kind} closed={self.closed}>"

class DSLInterpreter:
    def __init__(self):
        self.vars: Dict[str, Any] = {}
        self.funcs: Dict[str, Tuple[List[str], List[str]]] = {}  # name -> (param_list, body_lines)
        self.docs: List[str] = []
        self.attrs: Dict[str, Any] = {}
        self.return_value = None
        self.trace: List[str] = []

    def log(self, msg: str):
        self.trace.append(msg)

    def eval_expr(self, expr: str):
        """Evaluate simple expressions used in the DSL:
           - string literals in quotes
           - names (variables)
           - function-like calls open(...)
           - comma-separated bare tokens
        """
        expr = expr.strip()
        # string literal
        m = re.match(r'^"(.*)"$', expr)
        if m:
            return m.group(1)
        # .psf="..." style attribute
        m = re.match(r'^\.([a-zA-Z_]\w*)\s*=\s*"(.*)"$', expr)
        if m:
            self.attrs[m.group(1)] = m.group(2)
            self.log(f"set attr .{m.group(1)} = {m.group(2)}")
            return self.attrs[m.group(1)]
        # open(...) simulation
        m = re.match(r'^open\((.*)\)$', expr)
        if m:
            inner = m.group(1).strip()
            # heuristics: if inner contains 'db' treat as db, else file
            kind = "db" if "db" in inner or "db" in expr else "file"
            name = inner or ("<unnamed_"+kind+">")
            handle = SimHandle(name=name, kind=kind)
            self.log(f"open -> {handle!r}")
            return handle
        # bare name
        if expr in self.vars:
            return self.vars[expr]
        # comma-separated values -> list
        if ',' in expr:
            parts = [p.strip() for p in expr.split(',') if p.strip()]
            evaluated = [self.eval_expr(p) for p in parts]
            return evaluated
        # number?
        try:
            if expr.isdigit():
                return int(expr)
            return expr  # fallback: raw token
        except Exception:
            return expr

    def handle_assignment(self, line: str):
        # var fp = open(,1,1,1 parser)
        m = re.match(r'^var\s+([a-zA-Z_]\w*)\s*=\s*(.+)$', line)
        if not m:
            return False
        name, expr = m.group(1), m.group(2)
        # Some expressions include "parser" without quotes or parentheses; treat as part of args
        # Remove trailing parser token if present (heuristic)
        expr = expr.strip()
        # try direct evaluation
        value = self.eval_expr(expr)
        self.vars[name] = value
        self.log(f"var {name} = {value!r}")
        return True

    def handle_handle_call(self, line: str):
        # pattern: fp[close, 1] or fp[close,1]
        m = re.match(r'^([a-zA-Z_]\w*)\s*\[\s*([^\]]+)\s*\]\s*$', line)
        if not m:
            return False
        varname, inside = m.group(1), m.group(2)
        if varname not in self.vars:
            self.log(f"ERROR: unknown var {varname} for handle call")
            return True
        obj = self.vars[varname]
        # split by comma into method and args
        parts = [p.strip() for p in inside.split(',') if p.strip()]
        method = parts[0]
        args = []
        for p in parts[1:]:
            # try evaluate numeric or name
            try:
                args.append(int(p))
            except:
                if p in self.vars:
                    args.append(self.vars[p])
                else:
                    args.append(p.strip('"'))  # strip quotes if present
        # call method if exists
        if hasattr(obj, method):
            res = getattr(obj, method)(*args)
            self.log(f"{varname}.{method}({', '.join(map(str,args))}) -> {res!r}")
            return True
        else:
            self.log(f"ERROR: object {varname} has no method {method}")
            return True

    def handle_return(self, line: str):
        m = re.match(r'^return:\s*(.+)$', line)
        if not m:
            return False
        expr = m.group(1)
        self.return_value = self.eval_expr(expr)
        self.log(f"return -> {self.return_value!r}")
        return True

    def handle_doc(self, lines, i):
        # @doc starts a docblock; capture until next blank line or next directive/defp
        j = i+1
        doc_lines = []
        while j < len(lines):
            ln = lines[j].strip()
            if not ln:
                j += 1
                break
            if ln.startswith('!') or ln.startswith('defp') or ln.startswith('var') or ln.startswith('@') or ln.startswith('.'):
                break
            doc_lines.append(lines[j])
            j += 1
        doc_text = "\n".join(doc_lines).strip()
        self.docs.append(doc_text)
        self.log(f"@doc captured: {doc_text!r}")
        return j-1

    def handle_defp(self, line: str, lines, i):
        # defp gset, 1  OR defp get, dir, srcfile
        m = re.match(r'^defp\s+([a-zA-Z_]\w*)\s*,\s*(.*)$', line)
        if not m:
            return False, i
        name = m.group(1)
        params_raw = m.group(2).strip()
        params = [p.strip() for p in params_raw.split(',') if p.strip()]
        # function body: gather indented or following lines until blank or next defp/!
        body = []
        j = i+1
        while j < len(lines):
            ln = lines[j]
            if not ln.strip():
                j += 1
                break
            if ln.strip().startswith('defp') or ln.strip().startswith('!') or ln.strip().startswith('@') or ln.strip().startswith('.'):
                break
            body.append(ln)
            j += 1
        self.funcs[name] = (params, body)
        self.log(f"defp {name} params={params} body_lines={len(body)}")
        return True, j-1

    def handle_rmv_var(self, line: str):
        # is DSL arrow",f{true} " rmv var fp  OR rmv var fp
        m = re.search(r'rmv\s+var\s+([a-zA-Z_]\w*)', line)
        if not m:
            return False
        name = m.group(1)
        if name in self.vars:
            del self.vars[name]
            self.log(f"rmv var {name} -> removed")
        else:
            self.log(f"rmv var {name} -> not found")
        return True

    def handle_dot_psf(self, line: str):
        # .psf new  or .psf="parser_source_file"
        m = re.match(r'^\.psf\s+new\s*$', line)
        if m:
            self.attrs['psf'] = 'new'
            self.log(".psf set to new")
            return True
        m = re.match(r'^\.psf\s*=\s*"(.*)"$', line)
        if m:
            self.attrs['psf'] = m.group(1)
            self.log(f".psf = {m.group(1)!r}")
            return True
        return False

    def handle_rewrite(self, line: str):
        # !rewrite psf srcfile  -> simulate rewriting attribute 'psf' to value of srcfile var or literal
        m = re.match(r'^!rewrite\s+psf\s+([^\s]+)\s*$', line)
        if not m:
            return False
        arg = m.group(1)
        val = None
        if arg in self.vars:
            val = self.vars[arg]
        else:
            val = arg
        self.attrs['psf'] = val
        self.log(f"!rewrite psf {arg} -> psf set to {val!r}")
        return True

    def handle_get(self, line: str):
        # get DSL, lsp_dataset  OR get, dir, srcfile
        m = re.match(r'^(get(?:\s+[A-Za-z_]\w*)?)\s*,\s*(.+)$', line)
        if not m:
            return False
        # for simplicity, store a named dataset mapping
        left = m.group(1).strip()
        right = m.group(2).strip()
        self.vars['_last_get'] = (left, right)
        self.log(f"get -> left={left!r}, right={right!r}")
        return True

    def handle_directive_rule(self, line: str):
        # !rule.doc: .psf="parser_source_file"
        m = re.match(r'^!rule\.doc:\s*(.+)$', line)
        if not m:
            return False
        rest = m.group(1).strip()
        # apply as attribute or raw store
        if rest.startswith('.psf'):
            self.handle_dot_psf(rest)
        else:
            self.attrs['rule.doc'] = rest
            self.log(f"!rule.doc -> {rest!r}")
        return True

    def handle_write(self, line: str):
        # !write directive
        if line.strip() == '!write':
            self.log("!write executed (no-op in simulation)")
            return True
        return False

    def execute_line(self, line: str, lines=None, idx=0):
        ln = line.strip()
        if not ln:
            return idx
        # order of handlers matters
        if ln.startswith('!rule.doc:'):
            self.handle_directive_rule(ln)
            return idx
        if ln == '!write':
            self.handle_write(ln)
            return idx
        if ln.startswith('!rewrite'):
            self.handle_rewrite(ln)
            return idx
        if ln.startswith('var '):
            self.handle_assignment(ln)
            return idx
        if re.match(r'^[a-zA-Z_]\w*\s*\[', ln):
            self.handle_handle_call(ln)
            return idx
        if ln.startswith('return:'):
            self.handle_return(ln)
            return idx
        if ln.startswith('@doc'):
            new_idx = self.handle_doc(lines, idx)
            return new_idx
        if ln.startswith('defp'):
            ok, new_idx = self.handle_defp(ln, lines, idx)
            return new_idx
        if 'rmv var' in ln:
            self.handle_rmv_var(ln)
            return idx
        if ln.startswith('.psf'):
            self.handle_dot_psf(ln)
            return idx
        if ln.startswith('get'):
            self.handle_get(ln)
            return idx
        self.log(f"UNKNOWN: {ln}")
        return idx

    def run(self, script: str):
        self.trace = []
        self.return_value = None
        lines = script.splitlines()
        i = 0
        while i < len(lines):
            try:
                new_i = self.execute_line(lines[i], lines, i)
                i = new_i + 1
            except Exception as e:
                self.log(f"ERROR executing line {i+1}: {e}")
                i += 1
        return {
            "vars": self.vars,
            "funcs": {k: {"params": v[0], "body": v[1]} for k,v in self.funcs.items()},
            "attrs": self.attrs,
            "docs": self.docs,
            "return": self.return_value,
            "trace": self.trace
        }