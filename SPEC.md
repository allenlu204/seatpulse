# SeatPulse Backend 專案規格

## 專案目標

SeatPulse 是一個後端作品集專案，核心目標是展示訂位系統在多人同時請求時，仍能避免超賣的資料一致性設計。

本專案重點不在漂亮前端，而在於 reservation correctness、concurrency control、transaction design、DB invariant check 與測試證據。

## MVP 範圍

- restaurant slot
- reservation create
- reservation cancel
- basic waitlist flow
- concurrency correctness test
- DB invariant check
- JMeter evidence

## 暫不納入範圍

- 漂亮前端
- Jira automation
- AI assistant integration
- 舊 task management API integration
- advanced notification provider
- 複雜 dashboard

## 核心正確性要求

當多個使用者同時對同一個 restaurant slot 送出 reservation request 時，confirmed reservation count 不可超過 slot capacity。

## 最小正確性情境

- 一個 restaurant slot
- capacity = 1
- 兩個 concurrent reservation requests
- 最多只能有一個 request 成為 confirmed