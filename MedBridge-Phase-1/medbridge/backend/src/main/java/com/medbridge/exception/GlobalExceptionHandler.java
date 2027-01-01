package com.medbridge.exception;

import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import java.time.Instant;
import java.util.*;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private Map<String,Object> error(String message) {
        return Map.of("timestamp",Instant.now().toString(),"error",message);
    }
    @ExceptionHandler(ApiException.class)
    ResponseEntity<?> api(ApiException e) { return ResponseEntity.status(e.getStatus()).body(error(e.getMessage())); }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<?> validation(MethodArgumentNotValidException e) {
        Map<String,String> fields=new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f->fields.put(f.getField(),f.getDefaultMessage()));
        return ResponseEntity.badRequest().body(Map.of("error","Validation failed","fields",fields));
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<?> invalidJson() { return ResponseEntity.badRequest().body(error("Invalid request body")); }
    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    ResponseEntity<?> tooLarge() { return ResponseEntity.status(413).body(error("Choose a PNG or JPEG under 1 MB.")); }
    @ExceptionHandler({org.springframework.web.multipart.support.MissingServletRequestPartException.class,
                       org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalidParameter() { return ResponseEntity.badRequest().body(error("Check the file and request parameters.")); }
    @ExceptionHandler(org.springframework.dao.TransientDataAccessException.class)
    ResponseEntity<?> retry() { return ResponseEntity.status(503).body(error("Database busy. Refresh before trying again.")); }
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> conflict() { return ResponseEntity.status(409).body(error("A record with these details already exists")); }
}
