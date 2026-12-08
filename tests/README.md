# Cross-service tests

Folder ini menampung pengujian black-box yang berjalan terhadap stack Compose yang sudah
hidup (HTTP), bukan unit test. Unit dan integration test berada di `backend/test`.

Rencana: skenario webhook end-to-end, duplikasi `message_id`, dan retry sinkronisasi.
Perintah target: `bun test tests/` dari root repo.
