# SeatPulse Backend

SeatPulse 是一個後端作品集專案，核心目標是展示訂位系統在高併發情境下的資料一致性設計。

## 專案重點

本專案不以漂亮前端為主，而是聚焦在：

- reservation correctness
- concurrency control
- anti-overselling transaction design
- DB invariant check
- integration test
- concurrency correctness test
- JMeter load test evidence

## MVP 功能

- restaurant slot
- reservation create
- reservation cancel
- basic waitlist flow
- concurrency correctness test
- DB invariant check
- JMeter evidence

## 目前進度

Day 1 已完成：

- 建立 Jira Epic
- 建立 MVP child issues
- 完成 reservation data invariants 文件
- 建立 docs/reservation-correctness.md