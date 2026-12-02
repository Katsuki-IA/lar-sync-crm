export function configureClimbeWorkflow(workflow) {
  const node = name => {
    const result = workflow.nodes.find(candidate => candidate.name === name);
    if (!result) throw new Error("Nó ausente: " + name);
    return result;
  };
  const replace = (source, before, after) => {
    if (source.includes(after)) return source;
    if (!source.includes(before)) throw new Error("A configuração de origem mudou.");
    return source.replace(before, after);
  };
  if (workflow.id === "DXPC624Kgw9KYvaL") {
    for (const variant of ["com contato", "sem contato"]) {
      const router = node("Roteador " + variant);
      const rules = router.parameters.rules.values;
      if (rules.some(rule => rule.outputKey === "Climbe")) continue;
      const suffix = variant === "sem contato" ? " sem contato" : "";
      const source = node("Agenda envio ao Maestro" + suffix);
      const target = JSON.parse(JSON.stringify(source).replaceAll("Maestro", "Climbe").replaceAll("maestro", "climbe"));
      target.id = "climbe-enqueue-" + (suffix ? "sem" : "com");
      target.position[1] += 180;
      const rule = rules.find(rule => rule.outputKey === "Maestro");
      rules.push(JSON.parse(JSON.stringify(rule).replaceAll("Maestro", "Climbe").replaceAll("maestro", "climbe")));
      workflow.nodes.push(target);
      workflow.connections[router.name].main.push([{ node: target.name, type: "main", index: 0 }]);
    }
  } else if (workflow.id === "MGQIt0gFo3WMz9rG") {
    const query = node("Carregar contexto final").parameters;
    query.query = replace(query.query, "cred.maestro_crm_token,", "cred.maestro_crm_token,\n  cred.climbe_crm_token,");
    const code = node("Montar ação final").parameters;
    code.jsCode = replace(code.jsCode, "|| c.maestro_crm_token\n", "|| c.maestro_crm_token || c.climbe_crm_token\n");
  } else if (workflow.id === "SbrnKQgQ5S6yqZuf") {
    const header = node("HTTP Request").parameters.headerParameters.parameters.find(item => item.name === "x-crm-dispatch-token");
    header.value = replace(header.value, "maestro: credentials.maestro_crm_token,", "climbe: credentials.climbe_crm_token,\n    maestro: credentials.maestro_crm_token,");
  } else if (workflow.id === "qNiC07x86pYP6yqu") {
    if (!workflow.nodes.some(n => n.name === "Manual da API Climbe Sales")) {
      workflow.nodes.push({ id: "climbe-api-manual", name: "Manual da API Climbe Sales", type: "n8n-nodes-base.stickyNote", typeVersion: 1,
        position: [node("Config Climbe").position[0], node("Config Climbe").position[1] - 350],
        parameters: { width: 420, height: 260, content: "## Climbe Sales · Mirante\n[Manual oficial da API](https://climbe-sales.readme.io/reference) · [Acessar CRM](https://climbesales.wts.chat/)\n\nEmpresa 42. O HUB usa a fila de dispatch e registra o UUID do card no log de envio. Este fluxo permite exercitar as operações manualmente. Visita agendada move o card para Visita ao decorado e usa dueDate quando há data e hora." } });
    }
  } else throw new Error("Workflow desconhecido.");
  return { name: workflow.name, nodes: workflow.nodes, connections: workflow.connections, settings: workflow.settings };
}
