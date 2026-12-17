alter table private.kp_test_operator
  drop constraint kp_test_operator_phone_check,
  add constraint kp_test_operator_phone_check check (phone ~ '^55(31|41)9[0-9]{8}$');
