# Especificação de Segurança — Guia Pesqueira

## Invariantes de Dados
1. **Exclusividade Administrativa**: Nenhuma coleção de configuração (`categories`, `cities`, `plans`, `promotions`, `payments`, `admins`) pode ser criada, alterada ou removida por usuários não administradores.
2. **Sem Cadastro Público de Admin**: A coleção `/admins/{adminId}` é legível e gravável apenas por administradores já autenticados e com e-mail verificado (`email_verified == true`), tendo como administrador inicial o proprietário configurado no bootstrap das regras.
3. **Solicitações Sempre Pendentes**: Qualquer solicitação pública em `/submissionRequests/{requestId}` só pode ser criada com `status == 'pending'`, `adminNotes == ''`, limites rígidos de tamanho e campos permitidos exatos (`hasOnly`). Apenas administradores podem listar, visualizar, aprovar ou rejeitar solicitações.
4. **Publicação Controlada**: Nenhuma empresa enviada pelo formulário público entra diretamente em `/listings/{listingId}`. Somente o administrador pode criar registros em `/listings`.
5. **Métricas Isoladas**: Visitantes só podem incrementar `viewsCount` ou `whatsappClicks` em `+1` em listagens ativas (`isActive == true`), sendo bloqueada qualquer modificação em outros campos.
6. **Dados Financeiros Privados**: `/payments/{paymentId}` é estritamente restrito ao administrador.

## Dirty Dozen Payloads (Vetores de Ataque Bloqueados)
1. **Auto-promoção a Admin**: `POST /admins/attackerUid` com `{ email: "attacker@example.com", role: "owner" }` -> `PERMISSION_DENIED`.
2. **Bypass de E-mail Não Verificado**: Token com `email == ownerEmail` e `email_verified == false` -> `PERMISSION_DENIED`.
3. **Auto-aprovação no Formulário Público**: `POST /submissionRequests/req1` com `status: "approved"` -> `PERMISSION_DENIED`.
4. **Shadow Field em Solicitação**: `POST /submissionRequests/req2` incluindo campo extra `{ isFeatured: true, status: "pending" }` -> `PERMISSION_DENIED`.
5. **Leitura de PII de Solicitações por Terceiro**: `LIST /submissionRequests` por usuário não-admin -> `PERMISSION_DENIED`.
6. **Publicação Direta de Empresa por Visitante**: `POST /listings/biz1` por usuário não-admin -> `PERMISSION_DENIED`.
7. **Injeção de Selo Premium via Contador**: `PATCH /listings/biz1` alterando `viewsCount` e `planCode: "premium"` -> `PERMISSION_DENIED`.
8. **Adulteração Negativa ou Múltipla de Cliques**: `PATCH /listings/biz1` com `whatsappClicks: 999999` -> `PERMISSION_DENIED`.
9. **Criação de Promoção por Comerciante**: `POST /promotions/promo1` por usuário não-admin -> `PERMISSION_DENIED`.
10. **Leitura de Pagamentos por Visitante**: `GET /payments/pay1` ou `LIST /payments` por não-admin -> `PERMISSION_DENIED`.
11. **ID Poisoning (>128 chars ou caracteres inválidos)**: `POST /submissionRequests/../../admins/x` ou ID com 500 caracteres -> `PERMISSION_DENIED`.
12. **Timestamp Spoofing**: `POST /submissionRequests/req3` com `createdAt` no passado/futuro diferente de `request.time` -> `PERMISSION_DENIED`.
