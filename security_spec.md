# Especificação de Segurança — Guia Pesqueira

## Invariantes de Dados
1. **Exclusividade Administrativa e Bootstrap Seguro**: Nenhuma coleção de configuração (`categories`, `cities`, `plans`, `promotions`, `payments`, `admins`) pode ser criada, alterada ou removida por usuários não administradores. O administrador proprietário inicial (`edsonfrei7as7@gmail.com`) é validado com `email_verified == true` nas regras do servidor e semeia `/admins/{uid}` apenas após autenticação Google verificada.
2. **Sem Cadastro Público de Admin**: A coleção `/admins/{adminId}` é legível e gravável apenas por administradores já autenticados e com e-mail verificado (`email_verified == true`).
3. **Sem Imagens Base64 no Firestore**: Todos os campos de imagem (`logoUrl`, `galleryUrls`, `imageUrl`, `photoUrls`) aceitam exclusivamente URLs válidas (`https://`, `http://` ou caminhos de ativos estáticos `/assets/...`), com limite máximo de 2.000 caracteres e bloqueio explícito de URIs `data:` / Base64.
4. **Solicitações Sempre Pendentes e Validadas**: Qualquer solicitação pública em `/submissionRequests/{requestId}` exige ID com no mínimo 6 caracteres, telefone/WhatsApp em formato válido (`10..30` caracteres), `status == 'pending'`, `adminNotes == ''`, lista exata de campos (`hasOnly`) e timestamp do servidor (`request.time`). Apenas administradores podem listar, visualizar, aprovar ou rejeitar solicitações.
5. **Publicação Controlada**: Nenhuma empresa enviada pelo formulário público entra diretamente em `/listings/{listingId}`. Somente o administrador pode criar registros em `/listings`.
6. **Métricas Isoladas e Anti-Abuso**: Visitantes só podem incrementar `viewsCount` ou `whatsappClicks` em exatamente `+1` (número inteiro) em listagens reais ativas (`isActive == true && isDemo == false`), sendo bloqueada qualquer modificação em outros campos, decrementos, saltos numéricos ou uso de floats. No cliente, o envio público possui honeypot e cooldown persistido, e os contadores possuem janela de deduplicação para evitar spam automatizado.
7. **Dados Financeiros Privados**: `/payments/{paymentId}` é estritamente restrito ao administrador.

## Dirty Dozen Payloads (Vetores de Ataque Bloqueados)
1. **Auto-promoção a Admin**: `POST /admins/attackerUid` com `{ email: "attacker@example.com", role: "owner" }` -> `PERMISSION_DENIED`.
2. **Bypass de E-mail Não Verificado**: Token com `email == ownerEmail` e `email_verified == false` -> `PERMISSION_DENIED`.
3. **Injeção de Base64 no Formulário Público**: `POST /submissionRequests/req12345` com `photoUrls: ["data:image/jpeg;base64,/9j/4AAQ..."]` -> `PERMISSION_DENIED`.
4. **Auto-aprovação no Formulário Público**: `POST /submissionRequests/req12345` com `status: "approved"` -> `PERMISSION_DENIED`.
5. **Shadow Field em Solicitação**: `POST /submissionRequests/req12345` incluindo campo extra `{ isFeatured: true, status: "pending" }` -> `PERMISSION_DENIED`.
6. **Leitura de PII de Solicitações por Terceiro**: `LIST /submissionRequests` por usuário não-admin -> `PERMISSION_DENIED`.
7. **Publicação Direta de Empresa por Visitante**: `POST /listings/biz123` por usuário não-admin -> `PERMISSION_DENIED`.
8. **Injeção de Selo Premium via Contador**: `PATCH /listings/biz123` alterando `viewsCount` e `planCode: "premium"` -> `PERMISSION_DENIED`.
9. **Adulteração Múltipla, Negativa ou Float de Cliques**: `PATCH /listings/biz123` com `whatsappClicks: existing + 10` ou `whatsappClicks: existing + 0.5` -> `PERMISSION_DENIED`.
10. **Incremento em Registro Demonstrativo ou Inativo**: `PATCH /listings/demo-bistro` com `viewsCount: existing + 1` -> `PERMISSION_DENIED`.
11. **Leitura de Pagamentos por Visitante**: `GET /payments/pay1` ou `LIST /payments` por não-admin -> `PERMISSION_DENIED`.
12. **ID Poisoning e Timestamp Spoofing**: `POST /submissionRequests/a` (ID curto), ID com >128 chars, ou `createdAt != request.time` -> `PERMISSION_DENIED`.
