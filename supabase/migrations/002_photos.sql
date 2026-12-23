insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('progress-photos','progress-photos',false,3000000,array['image/jpeg','image/webp','image/png']);
create policy read_progress_photos on storage.objects for select to authenticated
 using (bucket_id='progress-photos' and split_part(name,'/',1)=(select auth.uid())::text);
create policy add_progress_photos on storage.objects for insert to authenticated
 with check (bucket_id='progress-photos' and split_part(name,'/',1)=(select auth.uid())::text);
create policy delete_progress_photos on storage.objects for delete to authenticated
 using (bucket_id='progress-photos' and split_part(name,'/',1)=(select auth.uid())::text);
