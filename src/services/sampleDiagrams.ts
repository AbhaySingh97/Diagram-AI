import type { SampleTemplate } from '../types';

export const SAMPLE_TEMPLATES: SampleTemplate[] = [
  {
    id: 'aws-serverless',
    title: 'AWS Serverless Architecture',
    category: 'architecture',
    description: 'CloudFront, API Gateway, Lambda, DynamoDB, S3, and Cognito auth flow.',
    iconName: 'Cloud',
    prompt: 'Design a scalable modern AWS serverless architecture with CloudFront CDN, API Gateway, Auth via Cognito, Lambda compute services, DynamoDB for fast data, and S3 for assets.',
    xml: `<mxfile host="app.diagrams.net">
  <diagram id="aws-arch" name="AWS Serverless">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1200" pageHeight="800" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        
        <mxCell id="c1" value="AWS Cloud Infrastructure" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#cbd5e1;strokeWidth=2;fontStyle=1;fontSize=14;fontColor=#1e293b;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="60" width="1040" height="560" as="geometry" />
        </mxCell>
        
        <mxCell id="client" value="&lt;b&gt;Web / Mobile Client&lt;/b&gt;&lt;br&gt;React &amp;amp; Mobile Apps" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="100" y="280" width="140" height="70" as="geometry" />
        </mxCell>

        <mxCell id="cf" value="&lt;b&gt;CloudFront CDN&lt;/b&gt;&lt;br&gt;Global Edge Caching" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#22c55e;strokeWidth=2;fontColor=#14532d;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="300" y="280" width="140" height="70" as="geometry" />
        </mxCell>
        
        <mxCell id="cognito" value="&lt;b&gt;Amazon Cognito&lt;/b&gt;&lt;br&gt;JWT / OAuth2 Auth" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#a855f7;strokeWidth=2;fontColor=#581c87;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="300" y="140" width="140" height="70" as="geometry" />
        </mxCell>

        <mxCell id="apigw" value="&lt;b&gt;API Gateway&lt;/b&gt;&lt;br&gt;REST &amp;amp; WebSocket API" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fff7ed;strokeColor=#f97316;strokeWidth=2;fontColor=#7c2d12;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="500" y="280" width="140" height="70" as="geometry" />
        </mxCell>

        <mxCell id="lambda1" value="&lt;b&gt;Auth &amp;amp; User Lambda&lt;/b&gt;&lt;br&gt;Node.js 20 Microservice" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef08a;strokeColor=#ca8a04;strokeWidth=2;fontColor=#713f12;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="700" y="180" width="160" height="65" as="geometry" />
        </mxCell>

        <mxCell id="lambda2" value="&lt;b&gt;Order &amp;amp; Core Lambda&lt;/b&gt;&lt;br&gt;Python / Go Microservice" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef08a;strokeColor=#ca8a04;strokeWidth=2;fontColor=#713f12;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="700" y="280" width="160" height="65" as="geometry" />
        </mxCell>

        <mxCell id="lambda3" value="&lt;b&gt;File Processing Lambda&lt;/b&gt;&lt;br&gt;Event-Driven Trigger" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef08a;strokeColor=#ca8a04;strokeWidth=2;fontColor=#713f12;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="700" y="380" width="160" height="65" as="geometry" />
        </mxCell>

        <mxCell id="dynamo" value="&lt;b&gt;Amazon DynamoDB&lt;/b&gt;&lt;br&gt;NoSQL Database (Low ms)" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="930" y="200" width="130" height="90" as="geometry" />
        </mxCell>

        <mxCell id="s3" value="&lt;b&gt;Amazon S3&lt;/b&gt;&lt;br&gt;Static Assets &amp;amp; Media" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ecfeff;strokeColor=#06b6d4;strokeWidth=2;fontColor=#164e63;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="930" y="360" width="130" height="90" as="geometry" />
        </mxCell>

        <mxCell id="e1" value="HTTPS" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#2563eb;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="client" target="cf">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e2" value="Authenticate" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#9333ea;strokeWidth=2;dashed=1;fontSize=11;" edge="1" parent="1" source="client" target="cognito">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e3" value="API Requests" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#ea580c;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="cf" target="apigw">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#ca8a04;strokeWidth=2;" edge="1" parent="1" source="apigw" target="lambda1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#ca8a04;strokeWidth=2;" edge="1" parent="1" source="apigw" target="lambda2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e6" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#ca8a04;strokeWidth=2;" edge="1" parent="1" source="apigw" target="lambda3">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e7" value="CRUD" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#059669;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="lambda1" target="dynamo">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e8" value="CRUD" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#059669;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="lambda2" target="dynamo">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="e9" value="Read / Write" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#0891b2;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="lambda3" target="s3">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
  },
  {
    id: 'microservices-mesh',
    title: 'Event-Driven Microservices',
    category: 'architecture',
    description: 'API Gateway, Order/Payment/Inventory Services, Kafka Event Bus, and Postgres/Redis.',
    iconName: 'Boxes',
    prompt: 'Create an event-driven microservices architecture diagram with API Gateway, Order Service, Payment Service, Inventory Service, Apache Kafka Event Bus, Redis Cache, and PostgreSQL.',
    xml: `<mxfile host="app.diagrams.net">
  <diagram id="microservices" name="Microservices Architecture">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1200" pageHeight="800" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        
        <mxCell id="k8s" value="Kubernetes Cluster / Service Mesh" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#94a3b8;strokeWidth=2;fontStyle=1;fontSize=14;fontColor=#0f172a;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="60" width="1020" height="560" as="geometry" />
        </mxCell>

        <mxCell id="gw" value="&lt;b&gt;Traefik API Gateway&lt;/b&gt;&lt;br&gt;Rate Limiting &amp;amp; TLS" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;" vertex="1" parent="1">
          <mxGeometry x="100" y="270" width="150" height="70" as="geometry" />
        </mxCell>

        <mxCell id="svc_order" value="&lt;b&gt;Order Service&lt;/b&gt;&lt;br&gt;REST API (Go / Gin)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="340" y="150" width="150" height="65" as="geometry" />
        </mxCell>

        <mxCell id="svc_pay" value="&lt;b&gt;Payment Service&lt;/b&gt;&lt;br&gt;Stripe &amp;amp; Webhooks" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="340" y="270" width="150" height="65" as="geometry" />
        </mxCell>

        <mxCell id="svc_inv" value="&lt;b&gt;Inventory Service&lt;/b&gt;&lt;br&gt;Stock Management" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="340" y="390" width="150" height="65" as="geometry" />
        </mxCell>

        <mxCell id="kafka" value="&lt;b&gt;Apache Kafka Event Bus&lt;/b&gt;&lt;br&gt;Topics: orders.created, payment.success" style="shape=process;whiteSpace=wrap;html=1;backgroundOutline=1;fillColor=#ede9fe;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#4c1d95;size=0.06;" vertex="1" parent="1">
          <mxGeometry x="580" y="150" width="200" height="305" as="geometry" />
        </mxCell>

        <mxCell id="db_pg" value="&lt;b&gt;PostgreSQL DB&lt;/b&gt;&lt;br&gt;Primary Data Store" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;" vertex="1" parent="1">
          <mxGeometry x="870" y="180" width="140" height="80" as="geometry" />
        </mxCell>

        <mxCell id="db_redis" value="&lt;b&gt;Redis Cluster&lt;/b&gt;&lt;br&gt;In-Memory Caching" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#fee2e2;strokeColor=#ef4444;strokeWidth=2;fontColor=#7f1d1d;" vertex="1" parent="1">
          <mxGeometry x="870" y="330" width="140" height="80" as="geometry" />
        </mxCell>

        <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#3b82f6;strokeWidth=2;" edge="1" parent="1" source="gw" target="svc_order">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#3b82f6;strokeWidth=2;" edge="1" parent="1" source="gw" target="svc_pay">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e3" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#3b82f6;strokeWidth=2;" edge="1" parent="1" source="gw" target="svc_inv">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e4" value="Publish Event" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#8b5cf6;strokeWidth=2;fontSize=10;" edge="1" parent="1" source="svc_order" target="kafka">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e5" value="Subscribe" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#8b5cf6;strokeWidth=2;fontSize=10;" edge="1" parent="1" source="kafka" target="svc_pay">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e6" value="Subscribe" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#8b5cf6;strokeWidth=2;fontSize=10;" edge="1" parent="1" source="kafka" target="svc_inv">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e7" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#10b981;strokeWidth=2;" edge="1" parent="1" source="kafka" target="db_pg">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e8" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#ef4444;strokeWidth=2;" edge="1" parent="1" source="kafka" target="db_redis">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
  },
  {
    id: 'auth-flow',
    title: 'OAuth2 / JWT Authentication Flow',
    category: 'flowchart',
    description: 'Detailed user login, password hash verification, token generation and refresh flow.',
    iconName: 'KeyRound',
    prompt: 'Draw an authentication flowchart for user login with Rate Limiting check, Argon2 password hash verification, issuing JWT Access & Refresh tokens, and error handling.',
    xml: `<mxfile host="app.diagrams.net">
  <diagram id="auth-flow" name="OAuth2 Authentication Flow">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1200" pageHeight="800" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        
        <mxCell id="start" value="Start: User Submits Login (POST /auth/login)" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontStyle=1;fontColor=#1e3a8a;" vertex="1" parent="1">
          <mxGeometry x="380" y="40" width="280" height="50" as="geometry" />
        </mxCell>

        <mxCell id="ratelimit" value="Check Rate Limit (Redis IP Bucket)" style="rhombus;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="420" y="130" width="200" height="80" as="geometry" />
        </mxCell>

        <mxCell id="err_rate" value="Return HTTP 429 Too Many Requests" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fee2e2;strokeColor=#ef4444;strokeWidth=2;fontColor=#7f1d1d;" vertex="1" parent="1">
          <mxGeometry x="730" y="145" width="200" height="50" as="geometry" />
        </mxCell>

        <mxCell id="find_user" value="Query Database: Find User by Email" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f1f5f9;strokeColor=#64748b;strokeWidth=2;fontColor=#0f172a;" vertex="1" parent="1">
          <mxGeometry x="420" y="250" width="200" height="50" as="geometry" />
        </mxCell>

        <mxCell id="user_exists" value="User Exists &amp;amp; Active?" style="rhombus;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="430" y="340" width="180" height="80" as="geometry" />
        </mxCell>

        <mxCell id="verify_pwd" value="Verify Password Hash (Argon2id)" style="rhombus;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="420" y="460" width="200" height="80" as="geometry" />
        </mxCell>

        <mxCell id="err_auth" value="Return HTTP 401 Invalid Credentials" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fee2e2;strokeColor=#ef4444;strokeWidth=2;fontColor=#7f1d1d;" vertex="1" parent="1">
          <mxGeometry x="730" y="400" width="200" height="50" as="geometry" />
        </mxCell>

        <mxCell id="gen_tokens" value="Generate JWT Access Token (15m)&lt;br&gt;&amp;amp; Refresh Token (7d)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#22c55e;strokeWidth=2;fontColor=#14532d;" vertex="1" parent="1">
          <mxGeometry x="410" y="580" width="220" height="60" as="geometry" />
        </mxCell>

        <mxCell id="success" value="Return HTTP 200 OK + Set HTTP-Only Cookie" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;fillColor=#dcfce7;strokeColor=#16a34a;strokeWidth=2;fontStyle=1;fontColor=#14532d;" vertex="1" parent="1">
          <mxGeometry x="375" y="680" width="290" height="50" as="geometry" />
        </mxCell>

        <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#64748b;strokeWidth=2;" edge="1" parent="1" source="start" target="ratelimit">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e2" value="Exceeded" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#ef4444;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="ratelimit" target="err_rate">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e3" value="Within Limit" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#22c55e;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="ratelimit" target="find_user">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#64748b;strokeWidth=2;" edge="1" parent="1" source="find_user" target="user_exists">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e5" value="No" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#ef4444;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="user_exists" target="err_auth">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e6" value="Yes" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#22c55e;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="user_exists" target="verify_pwd">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e7" value="Mismatch" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#ef4444;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="verify_pwd" target="err_auth">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e8" value="Match" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#22c55e;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="verify_pwd" target="gen_tokens">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e9" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#16a34a;strokeWidth=2;" edge="1" parent="1" source="gen_tokens" target="success">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
  },
  {
    id: 'ecommerce-erd',
    title: 'E-Commerce Database Schema (ERD)',
    category: 'erd',
    description: 'Entity Relationship Diagram with Users, Orders, OrderItems, Products, and Categories.',
    iconName: 'Database',
    prompt: 'Create an entity relationship diagram (ERD) for an e-commerce platform with Users, Orders, OrderItems, Products, and Categories tables with primary keys, foreign keys, and relationships.',
    xml: `<mxfile host="app.diagrams.net">
  <diagram id="erd-diagram" name="E-Commerce ERD">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1200" pageHeight="800" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />

        <mxCell id="tbl_users" value="&lt;b&gt;USERS&lt;/b&gt;&lt;hr&gt;+ id: UUID [PK]&lt;br&gt;+ email: VARCHAR [UNIQUE]&lt;br&gt;+ password_hash: VARCHAR&lt;br&gt;+ full_name: VARCHAR&lt;br&gt;+ created_at: TIMESTAMP" style="swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=26;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;align=left;spacingLeft=6;fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="60" y="160" width="190" height="120" as="geometry" />
        </mxCell>

        <mxCell id="tbl_orders" value="&lt;b&gt;ORDERS&lt;/b&gt;&lt;hr&gt;+ id: UUID [PK]&lt;br&gt;+ user_id: UUID [FK]&lt;br&gt;+ total_amount: DECIMAL&lt;br&gt;+ status: VARCHAR&lt;br&gt;+ created_at: TIMESTAMP" style="swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=26;fillColor=#f0fdf4;strokeColor=#22c55e;strokeWidth=2;align=left;spacingLeft=6;fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="340" y="160" width="190" height="120" as="geometry" />
        </mxCell>

        <mxCell id="tbl_items" value="&lt;b&gt;ORDER_ITEMS&lt;/b&gt;&lt;hr&gt;+ id: UUID [PK]&lt;br&gt;+ order_id: UUID [FK]&lt;br&gt;+ product_id: UUID [FK]&lt;br&gt;+ quantity: INT&lt;br&gt;+ unit_price: DECIMAL" style="swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=26;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;align=left;spacingLeft=6;fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="620" y="160" width="190" height="120" as="geometry" />
        </mxCell>

        <mxCell id="tbl_products" value="&lt;b&gt;PRODUCTS&lt;/b&gt;&lt;hr&gt;+ id: UUID [PK]&lt;br&gt;+ category_id: UUID [FK]&lt;br&gt;+ title: VARCHAR&lt;br&gt;+ price: DECIMAL&lt;br&gt;+ stock_count: INT" style="swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=26;fillColor=#ede9fe;strokeColor=#8b5cf6;strokeWidth=2;align=left;spacingLeft=6;fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="900" y="160" width="190" height="120" as="geometry" />
        </mxCell>

        <mxCell id="tbl_categories" value="&lt;b&gt;CATEGORIES&lt;/b&gt;&lt;hr&gt;+ id: UUID [PK]&lt;br&gt;+ name: VARCHAR&lt;br&gt;+ slug: VARCHAR [UNIQUE]&lt;br&gt;+ parent_id: UUID [FK]" style="swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=26;fillColor=#fae8ff;strokeColor=#d946ef;strokeWidth=2;align=left;spacingLeft=6;fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="900" y="370" width="190" height="105" as="geometry" />
        </mxCell>

        <mxCell id="r1" value="1 : N (places)" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#3b82f6;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="tbl_users" target="tbl_orders">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="r2" value="1 : N (contains)" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#22c55e;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="tbl_orders" target="tbl_items">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="r3" value="1 : N (item of)" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#f59e0b;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="tbl_products" target="tbl_items">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>

        <mxCell id="r4" value="1 : N (belongs to)" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#8b5cf6;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="tbl_categories" target="tbl_products">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
  },
  {
    id: 'ai-rag',
    title: 'AI RAG & Agent Pipeline',
    category: 'architecture',
    description: 'Retrieval Augmented Generation with Embeddings, Qdrant Vector DB, LLM reasoning, and Guardrails.',
    iconName: 'Sparkles',
    prompt: 'Design an AI RAG (Retrieval-Augmented Generation) pipeline diagram: User Query -> Input Guardrails -> Embedding Model -> Vector DB (Qdrant) -> Context Re-ranker -> LLM Generator -> Output Validation -> Streamed Response.',
    xml: `<mxfile host="app.diagrams.net">
  <diagram id="rag-arch" name="AI RAG Architecture">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1200" pageHeight="800" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />

        <mxCell id="u" value="&lt;b&gt;User Prompt&lt;/b&gt;&lt;br&gt;&amp;quot;Explain Q3 Financials&amp;quot;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;" vertex="1" parent="1">
          <mxGeometry x="60" y="260" width="150" height="70" as="geometry" />
        </mxCell>

        <mxCell id="guard_in" value="&lt;b&gt;Input Guardrails&lt;/b&gt;&lt;br&gt;Prompt Injection &amp;amp; PII Filter" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fee2e2;strokeColor=#ef4444;strokeWidth=2;fontColor=#7f1d1d;" vertex="1" parent="1">
          <mxGeometry x="260" y="260" width="160" height="70" as="geometry" />
        </mxCell>

        <mxCell id="embed" value="&lt;b&gt;Embedding Model&lt;/b&gt;&lt;br&gt;text-embedding-3 (1536d)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;" vertex="1" parent="1">
          <mxGeometry x="470" y="260" width="170" height="70" as="geometry" />
        </mxCell>

        <mxCell id="vdb" value="&lt;b&gt;Vector Database&lt;/b&gt;&lt;br&gt;Qdrant / Milvus (HNSW Index)" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ede9fe;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#4c1d95;" vertex="1" parent="1">
          <mxGeometry x="480" y="90" width="150" height="90" as="geometry" />
        </mxCell>

        <mxCell id="rerank" value="&lt;b&gt;Cohere Rerank v3&lt;/b&gt;&lt;br&gt;Cross-Encoder Scoring" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#22c55e;strokeWidth=2;fontColor=#14532d;" vertex="1" parent="1">
          <mxGeometry x="690" y="260" width="160" height="70" as="geometry" />
        </mxCell>

        <mxCell id="llm" value="&lt;b&gt;LLM Reasoner&lt;/b&gt;&lt;br&gt;Claude 3.5 / GPT-4o / Qwen" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fdf4ff;strokeColor=#d946ef;strokeWidth=2;fontColor=#701a75;" vertex="1" parent="1">
          <mxGeometry x="900" y="260" width="160" height="70" as="geometry" />
        </mxCell>

        <mxCell id="guard_out" value="&lt;b&gt;Hallucination Check&lt;/b&gt;&lt;br&gt;&amp;amp; Grounding Validator" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ecfeff;strokeColor=#06b6d4;strokeWidth=2;fontColor=#164e63;" vertex="1" parent="1">
          <mxGeometry x="900" y="410" width="160" height="70" as="geometry" />
        </mxCell>

        <mxCell id="ans" value="&lt;b&gt;Streamed Response&lt;/b&gt;&lt;br&gt;Grounded answer with citations" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;fillColor=#dcfce7;strokeColor=#16a34a;strokeWidth=2;fontColor=#14532d;fontStyle=1;" vertex="1" parent="1">
          <mxGeometry x="480" y="415" width="250" height="60" as="geometry" />
        </mxCell>

        <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#3b82f6;strokeWidth=2;" edge="1" parent="1" source="u" target="guard_in">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#ef4444;strokeWidth=2;" edge="1" parent="1" source="guard_in" target="embed">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e3" value="Cosine Sim" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#f59e0b;strokeWidth=2;fontSize=10;" edge="1" parent="1" source="embed" target="vdb">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e4" value="Top-K Chunks" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#8b5cf6;strokeWidth=2;fontSize=10;" edge="1" parent="1" source="vdb" target="rerank">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e5" value="Reranked Docs + Query" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#22c55e;strokeWidth=2;fontSize=10;" edge="1" parent="1" source="rerank" target="llm">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e6" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#d946ef;strokeWidth=2;" edge="1" parent="1" source="llm" target="guard_out">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e7" value="Verified Response" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#06b6d4;strokeWidth=2;fontSize=11;" edge="1" parent="1" source="guard_out" target="ans">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
  }
];
