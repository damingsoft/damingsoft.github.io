{{- /* 每篇文章的 Markdown 全文（输出到 /<slug>/index.md，供 <link rel="alternate" type="text/markdown"> 与 AI 引擎取用） */ -}}
{{- printf "# %s\n\n" .Title -}}
{{- if .Description }}{{ printf "> %s\n\n" .Description }}{{ end -}}
{{- printf "- 原文：%s\n- 发布：%s\n" .Permalink (.Date.Format "2006-01-02") -}}
{{- with .GetTerms "category" }}{{ printf "- 分类：%s\n" (index . 0).LinkTitle }}{{ end -}}
{{- with .GetTerms "tag" -}}
  {{- $names := slice -}}
  {{- range . }}{{ $names = $names | append .LinkTitle }}{{ end -}}
  {{- printf "- 标签：%s\n" (delimit $names "、") -}}
{{- end -}}
{{- "\n---\n\n" -}}
{{ .RawContent }}
