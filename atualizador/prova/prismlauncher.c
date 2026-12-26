#include <stdio.h>
#include <stdlib.h>
#include <string.h>
/* Imita o Prism: so importa que o executavel tenha este nome. A logica fica em provar.py. */
int main(int c, char **v) {
    char b[8192]; snprintf(b, sizeof b, "%s \"%s/provar.py\" --prism", getenv("PROVA_PYTHON"), getenv("PROVA_AQUI"));
    for (int i = 1; i < c; i++) { strcat(b, " \""); strcat(b, v[i]); strcat(b, "\""); }
    return system(b) ? 1 : 0;
}
